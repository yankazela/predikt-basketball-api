import { APIGatewayProxyEvent } from "aws-lambda";
import { ApiResponse, ResponseService } from "predikt-cdk-lib";
import { PredictionServiceImpl } from "../../services/predictions/PredictionServiceImpl";

export const get = async (event: APIGatewayProxyEvent): Promise<ApiResponse> => {
    const responseService = new ResponseService();
    try {
        const predictionService = new PredictionServiceImpl();
        
        const response = await predictionService.getPredictionConfigs();

        return responseService.success(response);
    } catch (error: any) {
        console.error("Error in application:", error.message);

        return responseService.failure({ errorMessage: error.message });
    }
};

export const getResultTypes = async (): Promise<ApiResponse> => {
    const responseService = new ResponseService();
    try {
        const predictionService = new PredictionServiceImpl();
        
        const response = await predictionService.getResultTypes();

        return responseService.success(response);
    } catch (error: any) {
        console.error("Error in application:", error.message);

        return responseService.failure({ errorMessage: error.message });
    }
};