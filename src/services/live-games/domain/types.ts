import { SoccerGame } from "predikt-sportsdata-lib";

export interface IPrediktPlayoffAggregateScore {
    teamAId?: number;
    teamAAggregateScore?: number;
    teamBId?: number;
    teamBAggregateScore?: number;
    winningTeamId?: number;
    created?: string;
    updated?: string;
}

export interface Score {
    home: number;
    away: number;
}

export interface IPrediktLiveGame {
    gameId: string;
    seasonId: string;
    awayTeamId?: string;
    homeTeamId?: string;
    dateTime?: string;
    status: {
        long: string;
        short: string;
    } 
    awayTeamName: string;
    homeTeamName: string;
    awayTeamLogo?: string;
    homeTeamLogo?: string;
    score: {
        quarter_1: Score;
        quarter_2: Score;
        quarter_3: Score;
        quarter_4: Score;
        over_time: Score;
        total: Score;
    }
}

export interface LiveGameResponse {
    competitionId: number;
    games: SoccerGame[];
}

export interface IPrediktLiveGamesResponse {
    competitionId: number;
    games: IPrediktLiveGame[];
}