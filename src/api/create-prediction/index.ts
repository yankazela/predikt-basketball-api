import { APIGatewayProxyEvent } from "aws-lambda";
import { ApiResponse, ResponseService } from "predikt-cdk-lib";
import { PredictionServiceImpl } from "../../services/predictions/PredictionServiceImpl";

export const create = async (event: APIGatewayProxyEvent): Promise<ApiResponse> => {
    const responseService = new ResponseService();
    try {
        const predictionService = new PredictionServiceImpl();
        if (event.body) {
            const body = JSON.parse(event.body);

            await predictionService.savePrediction(body);

            return responseService.success({ success: true });
        }

        return responseService.failure({ errorMessage: "missing body request" });
    } catch (error: any) {
        console.error("Error in application:", error.message);

        return responseService.failure({ errorMessage: error.message });
    }
};