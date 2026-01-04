import { StackProps} from "aws-cdk-lib";
export const projectName = 'predikt-basketball-api';

export interface CommonProps extends StackProps {
    stage: string;
    projectName: string;
    env: {
        account: string;
        region: string;
    },
}