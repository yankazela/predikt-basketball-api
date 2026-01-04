import { CfnOutput, Fn, Stack } from "aws-cdk-lib";
import { CfnCacheCluster, CfnSubnetGroup } from "aws-cdk-lib/aws-elasticache";
import { Construct } from "constructs";
import { SecurityGroup, Vpc } from "aws-cdk-lib/aws-ec2";
import { CommonProps, Network } from "predikt-cdk-lib";

export class ElastiCacheStack extends Stack {
	private redisCluster: CfnCacheCluster;

  	constructor(scope: Construct, id: string, props: CommonProps) {
    	super(scope, id, props);

		const network = new Network(this, props);

		// const subnetGroup = new CfnSubnetGroup(this, "RedisSubnetGroup", {
		// 	description: "Subnet group for Redis",
		// 	subnetIds: network.vpc.privateSubnets.map((subnet) => subnet.subnetId), // Private subnets from target VPC
		// });

		// this.redisCluster = new CfnCacheCluster(this, `${props.projectName}RedisCluster${props.stage}`, {
		// 	cacheNodeType: "cache.t3.micro",
		// 	engine: "redis",
		// 	numCacheNodes: 1,
		// 	clusterName: `${props.projectName}-redis-cluster-${props.stage}`,
		// 	vpcSecurityGroupIds: [network.securityGroup.securityGroupId],
		// 	cacheSubnetGroupName: subnetGroup.ref,
		// });

		// new CfnOutput(this, `RedisEndpoint${props.stage}`, {
        //     exportName: `RedisEndpoint${props.stage}`,
        //     value: this.redisCluster.attrRedisEndpointAddress,
        //     description: "The Redis endpoint",
        // });

		// new CfnOutput(this, `RedisPort${props.stage}`, {
        //     exportName: `RedisPort${props.stage}`,
        //     value: this.redisCluster.attrRedisEndpointPort,
        //     description: "The Redis port",
        // });

		// new CfnOutput(this, `RedisSgId${props.stage}`, {
		// 	exportName: `RedisSecurityGroupId-${props.stage}`,
      	// 	value: network.securityGroup.securityGroupId,
		// });

	}
}
