export interface Score {
    home: number;
    away: number;
}

export interface IPrediktGame {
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

export interface IPrediktGamesRequest {
    leagueId: string;
    season: string;
}

export interface IAreasRequest {
    [areaId: string]: IPrediktGamesRequest[]
}

export interface IFeaturedGamesConfig {
    areaId: string;
    competitions: {
        leagueId: string;
        season: string;
        games: IPrediktGame[]
    }[]
}