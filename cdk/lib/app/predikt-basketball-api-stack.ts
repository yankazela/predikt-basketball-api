import path = require("path");
import { Stack, Duration, Fn } from "aws-cdk-lib";
import { Port, SecurityGroup } from "aws-cdk-lib/aws-ec2";
import { Function } from "aws-cdk-lib/aws-lambda";
import { Lambda, Network, CommonProps} from "predikt-cdk-lib";
import { Construct } from "constructs";
import { Rule, Schedule } from "aws-cdk-lib/aws-events";
import { LambdaFunction } from "aws-cdk-lib/aws-events-targets";
import { Bucket } from "aws-cdk-lib/aws-s3";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import { Table } from "aws-cdk-lib/aws-dynamodb";
import { UserPool } from "aws-cdk-lib/aws-cognito";
import {
	AuthorizationType,
	LambdaIntegration,
	RestApi,
	CfnAuthorizer
} from "aws-cdk-lib/aws-apigateway";


export class PrediktBasketballApiStack extends Stack {
	private readonly apiGateway: RestApi;

	constructor(scope: Construct, id: string, props: CommonProps) {
		super(scope, id, props);

		const resourcePath = '/api/basketball';

		this.apiGateway = new RestApi(this, "ApiGateway", {
            restApiName: `${props.projectName}-gateway-${props.stage}`,
            description: "Basketball API Gateway",
			deployOptions: {
				stageName: props.stage,
			},
			defaultCorsPreflightOptions: {
                allowOrigins: ['*'],
                allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
                allowHeaders: ['Content-Type', 'X-Amz-Date', 'Authorization', 'X-Api-Key', 'X-Amz-Security-Token'],
            },
        });

		const rootResource = this.apiGateway.root;
		const baseResource = rootResource.resourceForPath(resourcePath);
		const gamesResource = baseResource.addResource("games");
		const featured = baseResource.addResource("featured");
		const predictionResource = baseResource.addResource('prediction');
        
		const lambdaIndex = "index.fetch";
		const buildFolder = "../../../../dist/api/";
		const network = new Network(this, props);
		const userPoolArn = Fn.importValue(`UserPoolArn-${props.stage}`);
		const secretname = Fn.importValue(`predikt-global-config-SecretName-${props.stage}`);
		// const redisEndpoint = Fn.importValue(`RedisEndpoint${props.stage}`);
		// const redisPort = Fn.importValue(`RedisPort${props.stage}`);

		const userPool = UserPool.fromUserPoolArn(
			this,
            "UserPool",
            userPoolArn,
		);

		const predictionsTable = Table.fromTableArn(
			this,
            "Predictions",
            Fn.importValue(`PrediktBasketballPredictions-${props.stage}`),
		);
		const liveGamesTable = Table.fromTableArn(
			this,
            "LiveGamesTable",
            Fn.importValue(`PrediktBasketballLiveGames-${props.stage}`),
		);
		const bucket = Bucket.fromBucketArn(
			this,
			"PrediktBasketballStorage",
			Fn.importValue(`PrediktBasketballStorage-${props.stage}`),
		);

		const smSecret = Secret.fromSecretCompleteArn(
			this,
			"configKmsKey",
			Fn.importValue(`predikt-global-config-SecretArn-${props.stage}`),
		) as Secret;

		const redisSecurityGroupId = Fn.importValue(`RedisSecurityGroupId-${props.stage}`);
		const redisSecurityGroup = SecurityGroup.fromSecurityGroupId(
			this,
			'ImportedRedisSG',
			redisSecurityGroupId
		);

		redisSecurityGroup.addIngressRule(
			network.securityGroup,
			Port.tcp(6379),
			'Allow Lambda to access Redis'
		);

		const fetchCompetitionGamesHandler = this.createHandler(
            lambdaIndex,
            `${buildFolder}fetch-games`,
            `${props.projectName}-fetch-game-competitions-${props.stage}`,
            network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
			}
		);

		bucket.grantReadWrite(fetchCompetitionGamesHandler);
		smSecret.grantRead(fetchCompetitionGamesHandler);

		const fetchBatchCompetitionGamesHandler = this.createHandler(
            "index.fetchBatch",
            `${buildFolder}fetch-games`,
            `${props.projectName}-fetch-batch-games-competitions-${props.stage}`,
            network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
			}
		);

		bucket.grantReadWrite(fetchBatchCompetitionGamesHandler);
		smSecret.grantRead(fetchBatchCompetitionGamesHandler);

		const getCachedGamesHandler = this.createHandler(
            "index.getCachedGames",
            `${buildFolder}fetch-live-games`,
            `${props.projectName}-get-cached-games-${props.stage}`,
            network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
				// REDIS_ENDPOINT: redisEndpoint,
                // REDIS_PORT: redisPort
			}
		);

		bucket.grantReadWrite(getCachedGamesHandler);
		smSecret.grantRead(getCachedGamesHandler);

		const fetchLiveGamesHandler = this.createHandler(
			lambdaIndex,
            `${buildFolder}fetch-live-games`,
            `${props.projectName}-fetch-live-games-${props.stage}`,
			network,
			{
				SECRET_NAME: secretname,
				// REDIS_ENDPOINT: redisEndpoint,
                // REDIS_PORT: redisPort,
				BUCKET_NAME: bucket.bucketName,
				LIVE_GAMES_TABLE_NAME: liveGamesTable.tableName
			}
		);

		liveGamesTable.grantReadWriteData(fetchLiveGamesHandler);
		bucket.grantReadWrite(fetchLiveGamesHandler);
		smSecret.grantRead(fetchLiveGamesHandler);

		const createPredictionHandler = this.createHandler(
			"index.create",
            `${buildFolder}create-prediction`,
            `${props.projectName}-create-prediction-${props.stage}`,
			network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
				PREDICTIONS_TABLE_NAME: predictionsTable.tableName
			}
		);

		predictionsTable.grantReadWriteData(createPredictionHandler);
		bucket.grantReadWrite(createPredictionHandler);
		smSecret.grantRead(createPredictionHandler);

		const fetchAreasHandler = this.createHandler(
			lambdaIndex,
            `${buildFolder}fetch-areas`,
            `${props.projectName}-fetch-areas-${props.stage}`,
			network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
			}
		);

		bucket.grantReadWrite(fetchAreasHandler);
		smSecret.grantRead(fetchAreasHandler);

		const fetchCompetitionsHandler = this.createHandler(
            lambdaIndex,
            `${buildFolder}fetch-competitions`,
            `${props.projectName}-fetch-competitions-${props.stage}`,
			network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
			}
		);

		bucket.grantReadWrite(fetchCompetitionsHandler);
		smSecret.grantRead(fetchCompetitionsHandler);

		const fetchFeaturedGamesHandler = this.createHandler(
            lambdaIndex,
            `${buildFolder}fetch-featured-games`,
            `${props.projectName}-fetch-featured-games-${props.stage}`,
			network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
			}
		);

		bucket.grantReadWrite(fetchFeaturedGamesHandler);
		smSecret.grantRead(fetchFeaturedGamesHandler);

		const getFeaturedGamesHandler = this.createHandler(
            "index.get",
            `${buildFolder}fetch-featured-games`,
            `${props.projectName}-get-featured-games-${props.stage}`,
			network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
			}
		);

		bucket.grantReadWrite(getFeaturedGamesHandler);
		smSecret.grantRead(getFeaturedGamesHandler);

		const getPredictionConfigsHandler = this.createHandler(
			"index.get",
			`${buildFolder}get-prediction-config`,
            `${props.projectName}-get-prediction-configs-${props.stage}`,
            network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
			}
		);

		bucket.grantReadWrite(getPredictionConfigsHandler);
		smSecret.grantRead(getPredictionConfigsHandler);

		const getResultConfigsHandler = this.createHandler(
			"index.getResultTypes",
			`${buildFolder}get-prediction-config`,
            `${props.projectName}-get-results-configs-${props.stage}`,
            network,
			{
				SECRET_NAME: secretname,
				BUCKET_NAME: bucket.bucketName,
			}
		);

		bucket.grantReadWrite(getResultConfigsHandler);
		smSecret.grantRead(getResultConfigsHandler);
		
		const cognitoAuthorizer = new CfnAuthorizer(this, `${props.projectName}-auth-${props.stage}`, {
			restApiId: this.apiGateway.restApiId,
			type: 'COGNITO_USER_POOLS',
            identitySource: 'method.request.header.Authorization',
            providerArns: [userPool.userPoolArn],
			name: `authorizer-${props.stage}`
		})

		baseResource
			.addResource('live-games')
			.addMethod(
				'GET',
				new LambdaIntegration(getCachedGamesHandler),
				{
					authorizer: {
						authorizerId: cognitoAuthorizer.ref,
					},
					authorizationType: AuthorizationType.COGNITO,
				}
			);

		gamesResource
			.addMethod(
                'POST',
                new LambdaIntegration(fetchBatchCompetitionGamesHandler),
                {
					authorizer: {
						authorizerId: cognitoAuthorizer.ref,
					},
					authorizationType: AuthorizationType.COGNITO,
				},
			);

		featured
			.addMethod(
                'GET',
                new LambdaIntegration(getFeaturedGamesHandler),
                {
					authorizer: {
						authorizerId: cognitoAuthorizer.ref,
					},
					authorizationType: AuthorizationType.COGNITO,
				},
			);

		gamesResource
			.addResource('{competitionId}')
			.addResource('{season}')
			.addMethod(
				'GET',
				new LambdaIntegration(fetchCompetitionGamesHandler),
				{
					authorizer: {
						authorizerId: cognitoAuthorizer.ref,
					},
					authorizationType: AuthorizationType.COGNITO,
				},
			);
		
		baseResource
			.addResource('predictions')
            .addMethod(
                'POST',
                new LambdaIntegration(createPredictionHandler),
				{
					authorizer: {
						authorizerId: cognitoAuthorizer.ref,
					},
					authorizationType: AuthorizationType.COGNITO,
				}
            );

		predictionResource
			.addResource('configs')
			.addMethod(
                'GET',
                new LambdaIntegration(getPredictionConfigsHandler),
                {
					authorizer: {
						authorizerId: cognitoAuthorizer.ref,
					},
					authorizationType: AuthorizationType.COGNITO,
				}
		);

		predictionResource
			.addResource('results')
			.addMethod(
                'GET',
                new LambdaIntegration(getResultConfigsHandler),
                {
					authorizer: {
						authorizerId: cognitoAuthorizer.ref,
					},
					authorizationType: AuthorizationType.COGNITO,
				}
		);

		const fiveMinuterule = new Rule(this, 'Every5MinutesRule', {
			schedule: Schedule.cron({ minute: '*/5', hour: '*' }),
			enabled: false // requires manual enablement
		});

		const twoDaysRule = new Rule(this, 'Every48HoursRule', {
			schedule: Schedule.rate(Duration.hours(48)),
			enabled: false // requires manual enablement
		});

		const twelveHoursRule = new Rule(this, 'Every12HoursRule', {
			schedule: Schedule.rate(Duration.hours(12)),
			enabled: false // requires manual enablement
		});
	  
		fiveMinuterule.addTarget(new LambdaFunction(fetchLiveGamesHandler));

		twoDaysRule.addTarget(new LambdaFunction(fetchAreasHandler));
        twoDaysRule.addTarget(new LambdaFunction(fetchCompetitionsHandler));

		twelveHoursRule.addTarget(new LambdaFunction(fetchFeaturedGamesHandler));
	}

	private createHandler(
		codePath: string,
        folder: string,
		name: string,
		network: Network,
		environmentVariables?: {
			[key: string]: string
		}
	): Function {
		const handler = new Lambda(this, {
			network,
			codePath,
            folder,
            timeout: 60 * 5,
			name,
			environmentVariables
		}).func;

        return handler;
	}
}
