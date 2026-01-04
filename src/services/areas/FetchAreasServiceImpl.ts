import { ConfigurationService } from "predikt-global-config";
import { BasketballGamesService } from "predikt-sportsdata-lib";
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { FetchAreasService } from "./FetchAreasService";


export class FetchAreasServiceImpl implements FetchAreasService {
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

    public async fetchAreas(): Promise<void> {
        try {
            const fileName = "areas/active_areas.json";
            const configuration = await this.configurationService.load();
            const basketballGamesService = new BasketballGamesService(
                {
                    key: configuration.basketball.sportsDataApiKey,
                    host: configuration.basketball.sportsDataApiHost
                },
                configuration.soccer.sportsDataBaseUrl
            );

            const areas = await basketballGamesService.fetchCountries();

            await this.saveToS3(fileName, JSON.stringify(areas));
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
}