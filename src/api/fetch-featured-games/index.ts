import { APIGatewayProxyEvent } from "aws-lambda";
import { ApiResponse, ResponseService } from "predikt-cdk-lib";
import { FetchCompetionGamesServiceImpl } from "../../services/games/FetchCompetionGamesServiceImpl";

export const fetch = async () => {
    try {
        const fetchCompetionGamesService = new FetchCompetionGamesServiceImpl();

        await fetchCompetionGamesService.fetchFeaturedGames();

        return
    } catch (error: any) {
        console.error("Error fetching competitions:", error.message);

        throw error;
    }
};

export const get = async (): Promise<ApiResponse> => {
    const responseService = new ResponseService();
    try {
        const fetchCompetionGamesService = new FetchCompetionGamesServiceImpl();
        const response = await fetchCompetionGamesService.getchFeaturedGames();

        return responseService.success(response);

    } catch (error: any) {
        console.error("Error in application:", error.message);

        throw error;
    }
};

