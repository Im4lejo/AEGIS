import { useLocalSearchParams } from "expo-router";
import SearchCatalog from "../../src/views/start/SearchCatalog";

export default function SearchResultsTab() {
    const { q, categoryId, categoryName } = useLocalSearchParams();
    const query = Array.isArray(q) ? q[0] : q || "";
    const selectedCategoryId = Array.isArray(categoryId) ? categoryId[0] : categoryId || "";
    const selectedCategoryName = Array.isArray(categoryName) ? categoryName[0] : categoryName || "";

    return (
        <SearchCatalog
            initialQuery={query}
            categoryId={selectedCategoryId}
            categoryName={selectedCategoryName}
            showBackButton
        />
    );
}
