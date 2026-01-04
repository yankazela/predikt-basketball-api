import { APIGatewayProxyEvent } from "aws-lambda";
import { ApiResponse, ResponseService } from "predikt-cdk-lib";
import { IAreasRequest } from "../../services/games/domain/types";
import { FetchCompetionGamesServiceImpl } from "../../services/games/FetchCompetionGamesServiceImpl";

export const fetch = async (event: APIGatewayProxyEvent): Promise<ApiResponse> => {
    const responseService = new ResponseService();
    try {
        const fetchCompetionGamesService = new FetchCompetionGamesServiceImpl();
        if (event.pathParameters) {
            const { competitionId, season } = event.pathParameters;

            if (!competitionId || !season) {
                return responseService.failure({ errorMessage: "missing league or season parameters" });
            }
            const response = await fetchCompetionGamesService.fetchCompetionGames(competitionId, season);

            return responseService.success(response);
        }

        return responseService.failure({ errorMessage: "missing body request" });
    } catch (error: any) {
        console.error("Error in application:", error.message);

        throw error;
    }
};

export const fetchBatch = async (event: APIGatewayProxyEvent): Promise<ApiResponse> => {
    const responseService = new ResponseService();
    try {
        const fetchCompetionGamesService = new FetchCompetionGamesServiceImpl();

        if (event.body) {
            const request: IAreasRequest = JSON.parse(event.body);

            const response = await fetchCompetionGamesService.fetchBatchCompetionGames(request);

            return responseService.success(response);
        }

        return responseService.failure({ errorMessage: "missing body request" });
    } catch (error: any) {
        console.error("Error in application:", error.message);

        throw error;
    }
};