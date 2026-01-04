import { IPrediktLiveGamesResponse } from "./domain/types";

export interface FetchLiveGamesService {
    fetchLiveGames(): Promise<void>;
    getLiveGamesFromCache(): Promise<IPrediktLiveGamesResponse[]>;
}