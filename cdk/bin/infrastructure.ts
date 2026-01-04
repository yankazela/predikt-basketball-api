import { App } from 'aws-cdk-lib';
import { ElastiCacheStack } from '../lib/infrastructure/elasticache';
import { projectName } from './project-names';
import { StorageStack } from '../lib/infrastructure/storages';

const app = new App();
const stage = (app.node.tryGetContext('stage') as string) || "dev";
const stackProps = {
    projectName,
    stage,
    name: "storage",
    env: {
      account: process.env.CDK_DEFAULT_ACCOUNT || "",
      region: process.env.CDK_DEFAULT_REGION || "us-east-1"
    },
};

new ElastiCacheStack(app, `${projectName}-elasticache-${stage}`, stackProps);
new StorageStack(app, `${projectName}-storage-${stage}`, stackProps);

app.synth();
