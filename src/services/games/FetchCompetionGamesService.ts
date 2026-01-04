import { IAreasRequest, IPrediktGame } from "./domain/types";

export interface FetchCompetionGamesService {
    fetchCompetionGames(
        leagueId: string,
        season: string
    ): Promise<IPrediktGame[]>;
    fetchSingleCompetionGame(
        leagueIdId: string,
        seasonId: string,
        gameId: string
    ): Promise<IPrediktGame | null>;
    fetchBatchCompetionGames(
        payload: IAreasRequest,
        isFeatured?: boolean
    ): Promise<Record<string, { leagueId: string; games: IPrediktGame[] }[]>>;
    fetchFeaturedGames(): Promise<void>;
    getchFeaturedGames(): Promise<Record<string, { leagueId: string; games: IPrediktGame[] }[]>>;
}