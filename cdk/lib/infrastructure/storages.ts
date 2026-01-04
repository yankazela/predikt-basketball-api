import { CfnOutput, Fn, RemovalPolicy, Stack } from 'aws-cdk-lib';
import { BlockPublicAccess, Bucket } from 'aws-cdk-lib/aws-s3';
import { Function } from "aws-cdk-lib/aws-lambda";
import { Construct } from 'constructs';
import { CommonProps } from "../../bin/project-names";
import { AttributeType, BillingMode, ProjectionType, Table } from 'aws-cdk-lib/aws-dynamodb';

export class StorageStack extends Stack {
    private readonly bucket: Bucket;
	private readonly liveGamesTable: Table;
    private readonly predictionsTable: Table;

	constructor(scope: Construct, id: string, props: CommonProps) {
		super(scope, id, props);

		// Define the DynamoDB table
        this.liveGamesTable = new Table(this, 'LiveGamesTable', {
            tableName: `${props.projectName}-livegames-${props.stage}`,
            partitionKey: { name: 'gameId', type: AttributeType.NUMBER },
            sortKey: { name: 'seasonId', type: AttributeType.NUMBER },
            billingMode: BillingMode.PAY_PER_REQUEST,
            removalPolicy: RemovalPolicy.DESTROY, // NOT recommended for production
        });

        // Define the DynamoDB table
        this.predictionsTable = new Table(this, 'PredictionsGamesTable', {
            tableName: `${props.projectName}-predictions-${props.stage}`,
            partitionKey: { name: 'id', type: AttributeType.STRING },
            sortKey: { name: 'userId', type: AttributeType.STRING },
            billingMode: BillingMode.PAY_PER_REQUEST,
            removalPolicy: RemovalPolicy.DESTROY, // NOT recommended for production
        });

        // Add a Global Secondary Index (GSI)
        this.predictionsTable.addGlobalSecondaryIndex({
            indexName: 'StatusIndex',
            partitionKey: { name: 'status', type: AttributeType.STRING },
            projectionType: ProjectionType.ALL,
        });

		// S3 bucket containing sports data
		this.bucket = new Bucket(this, "PrediktBasketballBucket", {
			bucketName: `${props.projectName}-storage-${props.stage}`,
			blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
			versioned: false,
			publicReadAccess: false
		});
		
		new CfnOutput(this, 'LiveGamesTableArn', {
			value: this.liveGamesTable.tableArn,
			description: "DynamoDB table ARN for live games",
            exportName: `PrediktBasketballLiveGames-${props.stage}`
		});

        new CfnOutput(this, 'PredictionsTableArn', {
			value: this.predictionsTable.tableArn,
			description: "DynamoDB table ARN for predictions",
            exportName: `PrediktBasketballPredictions-${props.stage}`
		});

        new CfnOutput(this, "PrediktBasketballBucketArn", {
            value: this.bucket.bucketArn,
            description: "S3 bucket ARN for Predikt Soccer API",
            exportName: `PrediktBasketballStorage-${props.stage}`
        });
	}
}
