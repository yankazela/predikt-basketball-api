import { v4 as uuidv4 } from 'uuid';
import { ConfigurationService } from "predikt-global-config";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { Area, BasketballCompetition } from "predikt-sportsdata-lib";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
    IPrediction,
    IPredictionGame,
    IPredictionConfig,
    ISeasonConfig,
    IResultType
} from "./domain/types";
import { PredictionService } from "./PredictionService";
import { FetchCompetionGamesServiceImpl } from "../games/FetchCompetionGamesServiceImpl";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getTodayDate } from '../../helpers/utils';

export class PredictionServiceImpl implements PredictionService {
    private bucketName: string;
    private secretName: string;
    private readonly s3Client: S3Client;
    private readonly dynamoDbClient: DynamoDBDocumentClient;
    private readonly predictionTableName: string;
    private readonly fetchCompetionGamesService: FetchCompetionGamesServiceImpl;
    private readonly configurationService: ConfigurationService;
        
    constructor() {
        this.bucketName = process.env.BUCKET_NAME || "";
        this.secretName = process.env.SECRET_NAME || "";
        this.s3Client = new S3Client({});
        this.predictionTableName = process.env.PREDICTIONS_TABLE_NAME || "";
        this.fetchCompetionGamesService = new FetchCompetionGamesServiceImpl();
        this.configurationService = new ConfigurationService(this.secretName);

        const client = new DynamoDBClient({});
        this.dynamoDbClient = DynamoDBDocumentClient.from(client, { marshallOptions: { convertEmptyValues: true }});
    }

    public async savePrediction(prediction: IPrediction): Promise<void> {
        try {
            const jobs = [];
            const delay = 1000;

            for (const game of prediction.games) {
                jobs.push(this.fetchAndValidateGameWithDelay(game, delay));
            }

            const validations = await Promise.all(jobs);
            const id = uuidv4();

            if (!validations.every(v => v)) {
                throw new Error("Some games are not valid");
            }

            const params = {
                TableName: this.predictionTableName,
                Item: { ...prediction, id },
            };
    
            await this.dynamoDbClient.send(new PutCommand(params));
        } catch (error: any) {
            console.error("Error saving prediction:", error.message);

            throw error;
        }
    }

    public async getResultTypes(): Promise<IResultType[]> {
        try {
            const data = await this.getFromS3("results/result_types.json") as IResultType[];

            if (!data) {
                throw new Error("No result types found");
            }

            return data;
        } catch (error: any) {
            console.error("Error fetching result types:", error.message);

            throw error;
        }
    }

    private async fetchAndValidateGameWithDelay(game: IPredictionGame, delay: number): Promise<boolean> {

        return new Promise<boolean>((resolve, reject) => {
            setTimeout(async () => {
                try {
                    const currentDate = new Date();
                    currentDate.setDate(currentDate.getDate());

                    if (game.startDateTime < currentDate.toISOString()) {
                        console.error("Game has already started:", game.id);
                        resolve(false);
                        return;
                    }
                    
                    const storedGame = await this.fetchCompetionGamesService.fetchSingleCompetionGame(
                        game.competitionId,
                        game.seasonId,
                        game.id
                    );

                    if (!storedGame) {
                        console.error("No stored game found for gameId:", game.id);
                        resolve(false);
                        return;
                    }

                    if (
                        storedGame.awayTeamId !== game.awayTeamId ||
                        storedGame.homeTeamId !== game.homeTeamId ||
                        storedGame.awayTeamName !== storedGame.awayTeamName ||
                        storedGame.homeTeamName!== storedGame.homeTeamName ||
                        storedGame.dateTime !== game.startDateTime ||
                        storedGame.seasonId !== game.seasonId
                    ) {
                        console.error(
                            "Stored game does not match with provided game:",
                            storedGame,
                            game
                        );
                        resolve(false);
                        return;
                    }

                    resolve(true);
                } catch (error: any) {
                    reject(error);
                }
            }, delay);
        });
    }

    public async getPredictionConfigs(): Promise<IPredictionConfig[]> {
        try {
            const predictionConfigs: IPredictionConfig[] = [];
            const configuration = await this.configurationService.load();
            const includedAreas = configuration.basketball.includedAreas.split(",");

            const data = await this.getFromS3("areas/active_areas.json") as Area[];
            const competionsData = await this.getFromS3("competitions/active_competitions.json") as BasketballCompetition[];

            if (!data) {
                throw new Error("Could not fetch config files from S3");
            }

            data.forEach(item => {
                if (!includedAreas.includes(item.name)) {
                    return;
                }

                const competitions = competionsData.filter(comp => comp.country.code === item.code);

                predictionConfigs.push({
                    areaId: item.code,
                    areaName: item.name,
                    countryCode: item.code,
                    flagPath: item.flag,
                    competitions: competitions ? competitions.map(competition => ({
                        id: competition.id.toString(),
                        name: competition.name,
                        type: competition.type,
                        logo: competition.logo,
                        currentSeason: this.getCurrentSeasonData(competition),
                    })) : []
                });
            });
                

            return this.sortPredictionConfigs(predictionConfigs);
        } catch (error: any) {
            console.error("Error fetching prediction configs:", error.message);

            throw error;
        }
    }

    public async getFromS3(fileName: string): Promise<Object | null> {
        try {
            const getObjectCommand = new GetObjectCommand({
                Bucket: this.bucketName,
                Key: fileName,
            });

            const data = await this.s3Client.send(getObjectCommand);

            if (!data.Body) {
                return null;
            }

            const bodyString = await data.Body?.transformToString();

            return JSON.parse(bodyString);

        } catch (error: any) {
            console.log(`Could not fetch document ${fileName} from S3: ${error.message}`);

            return null;
        }
    }

    private getCurrentSeasonData(competition: BasketballCompetition): ISeasonConfig | null {
        const currentSeason = competition.seasons?.find(
            season => season.end >= getTodayDate()
        );

        if (!currentSeason) {
            return null;
        }

        return {
            id: currentSeason.season,
            seasonYear: 0,
            startDateTime: currentSeason.start,
            endDateTime: currentSeason.end,
            isCurrentSeason: true,
        }
    }

    
    private async sortPredictionConfigs(configs: IPredictionConfig[]): Promise<IPredictionConfig[]> {
        const configuration = await this.configurationService.load();
        const areasPriorityList = configuration.soccer.areasPriorityList.split(",");

        return configs.sort((a, b) => {
            const indexA = areasPriorityList.indexOf(a.areaName);
            const indexB = areasPriorityList.indexOf(b.areaName);
    
            if (indexA !== -1 && indexB !== -1) return indexA - indexB;
            if (indexA !== -1) return -1;
            if (indexB !== -1) return 1;
    
            return a.areaName.localeCompare(b.areaName);
        });
    };

}