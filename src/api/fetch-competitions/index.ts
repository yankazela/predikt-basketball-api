import { FetchCompetitionsServiceImpl } from "../../services/competitions/FetchCompetitionsServiceImpl";

export const fetch = async () => {
    try {
        const fetchCompetitionsService = new FetchCompetitionsServiceImpl();

        await fetchCompetitionsService.fetchCompetitions();

        return
    } catch (error: any) {
        console.error("Error fetching competitions:", error.message);

        throw error;
    }
};
