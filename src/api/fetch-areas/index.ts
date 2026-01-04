import { FetchAreasServiceImpl } from "../../services/areas/FetchAreasServiceImpl";

export const fetch = async () => {
    try {
        const fetchAreasService = new FetchAreasServiceImpl();

        await fetchAreasService.fetchAreas();

        return
    } catch (error: any) {
        console.error("Error fetching areas:", error.message);

        throw error;
    }
};