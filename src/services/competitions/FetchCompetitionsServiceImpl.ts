import { ConfigurationService} from "predikt-global-config";
import { BasketballCompetition, BasketballGamesService } from "predikt-sportsdata-lib";
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { FetchCompetitionsService } from "./FetchCompetitionsService";
import { getTodayDate } from "../../helpers/utils";


export class FetchCompetitionsServiceImpl implements FetchCompetitionsService {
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
    
    public async fetchCompetitions(): Promise<void> {
        try {
            const allCompetitionsfileName = "competitions/all_competitions.json";
            const activeCompetitionsFileName = "competitions/active_competitions.json";
            const configuration = await this.configurationService.load();
            const basketballGamesService = new BasketballGamesService(
                {
                    key: configuration.basketball.sportsDataApiKey,
                    host: configuration.basketball.sportsDataApiHost
                },
                configuration.basketball.sportsDataBaseUrl
            );

            const competitions = await basketballGamesService.fetchCompetitions();

            const activeCompetitions = this.getActiveCompetitions(competitions);

            await this.saveToS3(allCompetitionsfileName, JSON.stringify(competitions));
            await this.saveToS3(activeCompetitionsFileName, JSON.stringify(activeCompetitions));
        } catch (error: any) {
            console.error("Error fetching areas:", error.message);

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

    private getActiveCompetitions(competitions: BasketballCompetition[]): BasketballCompetition[] {
        try {
            const today = getTodayDate();
            const currentDate = new Date();
            const oneWeekDate = new Date();

            currentDate.setDate(currentDate.getDate());
            oneWeekDate.setDate(oneWeekDate.getDate() + 7);

            const activeCompetitions = competitions.filter(competition => {
                const currentSeason = competition.seasons?.find(season => season.end >= today);

                if (currentSeason) {
                    if (
                        currentSeason.end >= currentDate.toISOString() &&
                        currentSeason.start <= oneWeekDate.toDateString()
                     ) {
                        return true;
                    }
                }

                return false;
           });

           return activeCompetitions;
        } catch (err: any) {
            console.error("Error fetching active competitions:", err.message);

            throw err;
        }
    }
}