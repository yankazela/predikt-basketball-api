export enum EStatus {
    RUNNING = "running",
    CLOSED = "closed",
    INITIATED = "initiated",
}
export interface IPredictionGame {
    id: string;
    competitionId: string;
    competitionName: string;
    areaId: string;
    areaName: string;
    seasonId: string;
    homeTeamId: string;
    homeTeamName: string;
    homeTeamCountry: number;
    awayTeamId: string;
    awayTeamName: string;
    awayTeamCountry: number;
    roundId: string;
    roundName: string;
    startDateTime: string;
    endDateTime: string;
    predictionId: string;
    resultId: string;
    prediction: string;
    predictionDisplayName: string;
}

export interface IPrediction {
    id?: string;
    userId: string;
    userPseudo: string;
    datetime: string;
    games: IPredictionGame[];
    status: EStatus;
    firstGameId: string;
    lastGameId: string;
    potentialEarning?: number;
    placement?: number;
    currency?: string;
    postText?: string;
}

export interface ISeasonConfig {
    id: string;
    seasonYear: number;
    startDateTime: string;
    endDateTime: string;
    name?: string;
    isCurrentSeason: boolean;
}

export interface ICompetitionConfig {
    id: string;
    name: string;
    currentSeason: ISeasonConfig | null;
    gender?: string;
    type?: string;
    logo?: string;
}


export interface IPredictionConfig {
    areaId: string;
    areaName: string;
    countryCode: string;
    flagPath?: string;
    competitions: ICompetitionConfig[];
}

export interface IResult {
    id: string;
    type: string;
    for: string;
    name: string;
    display: string;
}

export interface IResultType {
    id: string;
    label: string;
    results: IResult[];
}