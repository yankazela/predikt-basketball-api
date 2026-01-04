import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { ConfigurationService} from "predikt-global-config";
import { BasketballCompetition, BasketballGame, BasketballGamesService } from "predikt-sportsdata-lib";
import { RedisClientType} from "redis";
import { IPrediktLiveGamesResponse, IPrediktLiveGame } from "./domain/types"
import { FetchLiveGamesService } from "./FetchLiveGamesService";

export class FetchLiveGamesServiceImpl implements FetchLiveGamesService {
    private currentDelay: number = 0;
    private readonly redisEndpoint: string;
    private readonly redisPort: string;
    private readonly secretName: string;
    private readonly bucketName: string;
    private readonly redisClient: RedisClientType;
	private readonly s3Client: S3Client;
    private readonly configurationService: ConfigurationService;
    
    constructor() {
        // this.redisEndpoint = process.env.REDIS_ENDPOINT || "";
        // this.redisPort = process.env.REDIS_PORT || "";
        this.secretName = process.env.SECRET_NAME || "";
        this.bucketName = process.env.BUCKET_NAME || "";
        this.s3Client = new S3Client({});
        this.configurationService = new ConfigurationService(this.secretName);
        // this.redisClient = createClient({
        //     url: `redis://${this.redisEndpoint}:${this.redisPort}`
        // });

        // (async () => {
        //     try {
        //         await this.redisClient.connect();
        //         console.log("Connected to Redis");
        //     } catch (error) {
        //         console.error("Failed to connect to Redis:", error);
        //         throw error;
        //     }
        // })();
    }
    public async fetchLiveGames(): Promise<void> {
        try {
            const delay = 5000;
            const jobs = [];
            const currentDate = new Date();
            const activeCompetitionsFileName = "competitions/active_competitions.json";
            const configuration = await this.configurationService.load();
            const competitions: BasketballCompetition[] = await this.getFromS3(activeCompetitionsFileName);
            
            const basketballGamesService = new BasketballGamesService(
                {
                    key: configuration.basketball.sportsDataApiKey,
                    host: configuration.basketball.sportsDataApiHost
                },
                configuration.basketball.sportsDataBaseUrl
            );

            currentDate.setDate(currentDate.getDate());

            for (const competition of competitions) {
                jobs.push(this.fetchGamesWithDelay(
                    competition.id,
                    currentDate.toISOString().split('T')[0],
                    basketballGamesService,
                    delay,
                ));

                this.currentDelay = this.currentDelay + delay;
            }

            const games = await Promise.all(jobs);

            console.log("live games", JSON.stringify(games));

            // await this.storeGamesInRedis("live_games", games, 5 * 60 * 1000);
            // pause cache for cost until go live
            await this.saveToS3("live_games", JSON.stringify(games));
        } catch (error: any) {
            console.error("Error fetching live games:", error.message);

            throw error;
        }
    }

    public async getFromS3(fileName: string) {
        try {
            const getObjectCommand = new GetObjectCommand({
                Bucket: this.bucketName,
                Key: fileName,
            });

            const data = await this.s3Client.send(getObjectCommand);

            if (!data.Body) {
                throw new Error(`No data found in S3 for ${fileName}`);
            }

            const bodyString = await data.Body?.transformToString();

            return JSON.parse(bodyString);
        } catch (error: any) {
            throw new Error(`Could not fetch document ${fileName} from S3: ${error.message}`);
        }
    }

    private async fetchGamesWithDelay(
        competition: number,
        date: string,
        basketballGamesService: BasketballGamesService,
        delay: number
    ): Promise<IPrediktLiveGamesResponse> {

        return new Promise<IPrediktLiveGamesResponse>((resolve, reject) => {
            setTimeout(async () => {
                try {
                    const liveGames = await basketballGamesService.fetchLiveGames(competition.toString());

                    resolve({
                        competitionId: competition,
                        games: liveGames.map(game => this.mappLiveGamesToPredikt(game))
                    });
                } catch (error: any) {
                    reject(error);
                }
            }, delay);
        });
    }

    private async storeGamesInRedis(
        key: string,
        games: IPrediktLiveGamesResponse[],
        ttlInSeconds?: number
    ): Promise<void> {
        try {
            const jsonString = JSON.stringify(games);
            
            if (ttlInSeconds) {
                await this.redisClient.set(key, jsonString, { EX: ttlInSeconds });
            } else {
                await this.redisClient.set(key, jsonString);
            }

            await this.shutdown();
      
            console.log(`Object stored in Redis under key: ${key}`);
        } catch (error) {
            console.error("Failed to store object in Redis:", error);

            throw error;
        }
    }

    public async saveToS3(fileName: string, body: string): Promise<void> {
        try {
            const data = {
                Bucket: this.bucketName,
                Key: `live/${fileName}.json`,
                Body: body,
                ContentType: 'application/json',
            };

            const uploadCommand = new PutObjectCommand(data);

            await this.s3Client.send(uploadCommand);

        } catch (error: any) {
            throw new Error(`Could not save document ${fileName} to S3: ${error.message}`);
        }
    }

    private mappLiveGamesToPredikt(game: BasketballGame): IPrediktLiveGame {
        return {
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
        };
    }

    public async getLiveGamesFromCache(): Promise<IPrediktLiveGamesResponse[]> {
        try {
            const games = await this.redisClient.get("live_games");

            if (!games) {
                throw new Error("No live games found in Redis cache");
            }

            await this.shutdown();

            return JSON.parse(games);
        } catch (error: any) {
            console.error("Failed to get live games from Redis cache:", error);
            throw error;
        }
    }

    private async shutdown(): Promise<void> {
        try {
            await this.redisClient.quit();
            console.log("Redis client closed successfully");
        } catch (error) {
            console.error("Error closing Redis client:", error);
        }
    }
}