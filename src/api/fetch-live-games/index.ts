import { ApiResponse, ResponseService } from "predikt-cdk-lib";
import { FetchLiveGamesServiceImpl } from "../../services/live-games/FetchLiveGamesServiceImpl";

export const fetch = async () => {
    try {
        const fetchLiveGamesService = new FetchLiveGamesServiceImpl();

        await fetchLiveGamesService.fetchLiveGames();

        return
    } catch (error: any) {
        console.error("Error in application:", error.message);

        throw error;
    }
};

export const getCachedGames = async (): Promise<ApiResponse> => {
    const responseService = new ResponseService();
    try {
        const fetchLiveGamesService = new FetchLiveGamesServiceImpl();

        // const cachedGames = await fetchLiveGamesService.getLiveGamesFromCache();
        // paused for cost untill go live
        const cachedGames = await fetchLiveGamesService.getFromS3(`live/live_games.json`);

        return responseService.success(cachedGames);
    } catch (error: any) {
        console.error("Error in application:", error.message);

        return responseService.failure({ errorMessage: error.message });
    }
}