import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { IAreasRequest, IPrediktGame } from "./domain/types"
import { FetchCompetionGamesService } from "./FetchCompetionGamesService";
import { ConfigurationService } from "predikt-global-config";
import { Area, BasketballCompetition, BasketballGamesService } from "predikt-sportsdata-lib";
import { getTodayDate } from "../../helpers/utils";

export class FetchCompetionGamesServiceImpl implements FetchCompetionGamesService {
        private readonly configurationService: ConfigurationService;
        private readonly s3Client: S3Client;
        private bucketName: string;
        private secretName: string;
    
        constructor() {
            this.bucketName = process.env.BUCKET_NAME || "";
            this.secretName = process.env.SECRET_NAME || "";
            this.s3Client = new S3Client({});
            this.configurationService = new ConfigurationService(this.secretName);
        }

    public async fetchCompetionGames(league: string, season: string, isFeatured?: boolean): Promise<IPrediktGame[]> {
    
        try {
            let mappedGames: IPrediktGame[];
            const fileName = `games/${league}/${season}.json`;
            if (!isFeatured) {
                const storedGames= await this.getValidGamesFromS3(fileName);
                const currentDate = new Date();

                currentDate.setDate(currentDate.getDate());

                if (storedGames) {
                    return storedGames;
                }
            }

            const configuration = await this.configurationService.load();

            const basketballGamesService = new BasketballGamesService(
                {
                    key: configuration.basketball.sportsDataApiKey,
                    host: configuration.basketball.sportsDataApiHost
                },
                configuration.basketball.sportsDataBaseUrl
            );

            const games = !isFeatured ?
                await basketballGamesService.fetchCompetitionGames(league, season) :
                await basketballGamesService.fetchFeaturedGames(league);

            mappedGames = games.map(game => ({
            // mappedGames = games.filter(game => game.Day && game.Day >= currentDate.toDateString() ).map(game => ({
                gameId: game.id.toString(),
                seasonId: game.league.season.toString(),
                awayTeamId: game.teams.away.id.toString(),
                homeTeamId: game.teams.home.id.toString(),
                dateTime: game.date,
                status: {
                    long: game.status.long,
                    short: game.status.short
                },
                awayTeamName: game.teams.away.name,
                awayTeamLogo: game.teams.away.logo,
                homeTeamName: game.teams.home.name,
                homeTeamLogo: game.teams.home.logo,
                score: {
                    quarter_1: {
                        away: game.scores.away.quarter_1,
                        home: game.scores.home.quarter_1
                    },
                    quarter_2: {
                        away: game.scores.away.quarter_2,
                        home: game.scores.home.quarter_2
                    },
                    quarter_3: {
                        away: game.scores.away.quarter_3,
                        home: game.scores.home.quarter_3
                    },
                    quarter_4: {
                        away: game.scores.away.quarter_4,
                        home: game.scores.home.quarter_4
                    },
                    over_time: {
                        away: game.scores.away.over_time,
                        home: game.scores.home.over_time
                    },
                    total: {
                        away: game.scores.away.total,
                        home: game.scores.home.total
                    }
                }
            }));
            
            if (!isFeatured) {
                await this.saveToS3(fileName, JSON.stringify(mappedGames));
            }

            return mappedGames;
        } catch (error: any) {
            console.error("Error fetching games:", error.message);

            throw error;
        }
    }

    public async fetchBatchCompetionGames(
        payload: IAreasRequest,
        isFeatured?: boolean
    ): Promise<Record<
        string, { leagueId: string; games: IPrediktGame[] }[]>
    > {
        try {
            const delay = 1500;
            const jobs = [];
            const games: Record<string, { leagueId: string; games: IPrediktGame[] }[]> = {};

            Object.keys(payload).forEach(key => {
                games[key] = [];
            });
            
            for (const [key, value] of Object.entries(payload)) {
                for (const item of value) {
                    jobs.push(this.fetchCompetionGamesWithDelay(key, item.leagueId, item.season, delay, isFeatured));
                }
            }
            
            const results = await Promise.all(jobs);

            for (const result of results) {
                games[result.areaId].push({
                    leagueId: result.leagueId,
                    games: result.games
                });
            }

            return games;
        } catch (error: any) {
            console.error("Error fetching batch games:", error.message);

            throw error;
        }
    }

    private async fetchCompetionGamesWithDelay(
        areaId: string,
        leagueId: string,
        seasonId: string,
        delay: number,
        isFeatured?: boolean
    ): Promise<{ 
        areaId: string;
        leagueId: string;
        games: IPrediktGame[]
    }> {

        return new Promise<{ 
            areaId: string;
            leagueId: string;
            games: IPrediktGame[]
        }>((resolve, reject) => {
            setTimeout(async () => {
                try {
                    const games = await this.fetchCompetionGames(leagueId, seasonId, isFeatured)

                    resolve({ areaId, leagueId, games });
                } catch (error: any) {
                    reject(error);
                }
            }, delay);
        });
    }

    public async fetchSingleCompetionGame(
        league: string,
        season: string,
        gameId: string
    ): Promise<IPrediktGame | null> {
        try {
            const games = await this.fetchCompetionGames(league, season);
            const game = games.find(g => g.gameId === gameId);

            if (!game) {
                return null;
            }

            return game;
        } catch (error: any) {
            console.error("Error fetching single game:", error.message);

            throw error;
        }
    }

    public async fetchFeaturedGames(): Promise<void> {
        try {
            const today = getTodayDate();
            const payload: IAreasRequest = {};
            const areaData = await this.getFromS3("areas/active_areas.json") as Area[];
            const competionsData = await this.getFromS3("competitions/active_competitions.json") as BasketballCompetition[];

            console.log(JSON.stringify(competionsData));

            for (const data of areaData) {
                const competitions = competionsData?.filter(
                    competition => competition.country.code === data.code && competition.seasons.find(season => season.end > today)
                ).map(competition => ({
                    leagueId: competition.id.toString(),
                    season: competition.seasons.find(season => season.end > today)?.season.toString() || "",
                }));

                if (competitions && competitions.length > 0) {
                    payload[data.code.toString()] = competitions
                }
            }

            const results = await this.fetchBatchCompetionGames(payload, true);

            for (const [key, values] of Object.entries(results)) {
                results[key] = values.filter(item => item.games.length > 0)
            }

            const filteredData = Object.fromEntries(
                Object.entries(results).filter(([_, value]) => value.length > 0)
            );

            await this.saveToS3("featured-games/games.json", JSON.stringify(filteredData));

        } catch (error: any) {
            console.error("Error fetching featured games:", error.message);

            throw error;
        }
    }
    public async getchFeaturedGames(): Promise<Record<string, { leagueId: string; games: IPrediktGame[] }[]>> {
        try {
            const data = await this.getFromS3("featured-games/games.json") as Record<string, { leagueId: string; games: IPrediktGame[] }[]>;

            return data;
        } catch (error: any) {
            console.error("Error fetching featured games:", error.message);

            throw error;
        }
    }

    public async saveToS3(fileName: string, body: string): Promise<void> {
        try {
            const data = {
                Bucket: this.bucketName,
                Key: fileName,
                Body: body,
                ContentType: 'application/json',
            };

            const uploadCommand = new PutObjectCommand(data);

            await this.s3Client.send(uploadCommand);

        } catch (error: any) {
            throw new Error(`Could not save document ${fileName} to S3: ${error.message}`);
        }
    }

    public async getValidGamesFromS3(fileName: string): Promise<IPrediktGame[] | null> {
        try {
            const getObjectCommand = new GetObjectCommand({
                Bucket: this.bucketName,
                Key: fileName,
            });

            const data = await this.s3Client.send(getObjectCommand);

            if (!data.LastModified) {
                return null;
            }

            const lastModified = new Date(data.LastModified);
            const now = new Date();
            const timeDifferenceInMs = now.getTime() - lastModified.getTime();
            const hoursDifference = timeDifferenceInMs / (1000 * 60 * 60);

            if (hoursDifference < 24) {

                if (!data.Body) {
                    return null;
                }
    
                const bodyString = await data.Body?.transformToString();
    
                return JSON.parse(bodyString);
            }

            return null;

        } catch (error: any) {
            console.log(`Could not fetch document ${fileName} from S3: ${error.message}`);

            return null;
        }
    }

    public async getFromS3(fileName: string): Promise<Object | null> {
        try {
            const getObjectCommand = new GetObjectCommand({
                Bucket: this.bucketName,
                Key: fileName,
            });

            const data = await this.s3Client.send(getObjectCommand);

            if (data.Body) {

                const bodyString = await data.Body?.transformToString();
    
                return JSON.parse(bodyString);
            }

            return null;

        } catch (error: any) {
            console.log(`Could not fetch document ${fileName} from S3: ${error.message}`);

            return null;
        }
    }
}