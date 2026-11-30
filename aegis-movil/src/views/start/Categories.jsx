import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useCategoriesViewModel } from "../../viewmodels/catalog/useCatalogViewModel";

const categoryIcons = {
    celulares: "phone-portrait-outline",
    componentes: "hardware-chip-outline",
    computadores: "laptop-outline",
    consolas: "game-controller-outline",
    drones: "airplane-outline",
    fotografía: "camera-outline",
    periféricos: "headset-outline",
    redes: "wifi-outline",
};

export default function Categorias() {
    const router = useRouter();
    const { categories, errorMessage, isLoading } = useCategoriesViewModel();

    return (
        <View style={styles.section}>
            <View style={styles.heading}>
                <Text style={styles.title}>Categorías</Text>
                <Text style={styles.subtitle}>Explora por categoría</Text>
            </View>
            {isLoading ? (
                <View style={styles.state}>
                    <ActivityIndicator color="#6547E8" />
                    <Text style={styles.stateText}>Cargando categorías...</Text>
                </View>
            ) : errorMessage ? (
                <Text accessibilityRole="alert" style={styles.error}>
                    {errorMessage}
                </Text>
            ) : categories.length ? (
                <FlatList
                    data={categories}
                    keyExtractor={(item) => String(item.id)}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.list}
                    renderItem={({ item }) => (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Ver productos de ${item.nombre}`}
                            onPress={() => router.push({
                                pathname: "/(tabs)/search-results",
                                params: {
                                    q: "",
                                    categoryId: String(item.id),
                                    categoryName: item.nombre,
                                },
                            })}
                            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                        >
                            <LinearGradient
                                colors={["#4932A9", "#25205F"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.gradient}
                            >
                                <View style={styles.cardHeader}>
                                    <View style={styles.iconContainer}>
                                        <Ionicons
                                            name={categoryIcons[item.nombre?.toLocaleLowerCase()] || "grid-outline"}
                                            size={22}
                                            color="#FFFFFF"
                                        />
                                    </View>
                                    <Ionicons name="arrow-forward" size={17} color="#DCD6FF" />
                                </View>
                                <Text numberOfLines={2} style={styles.cardTitle}>
                                    {item.nombre}
                                </Text>
                                <Text numberOfLines={2} style={styles.cardDescription}>
                                    {item.descripcion || "Explorar productos"}
                                </Text>
                            </LinearGradient>
                        </Pressable>
                    )}
                />
            ) : (
                <Text style={styles.stateText}>No hay categorías disponibles.</Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    section: {
        marginTop: 18,
    },
    heading: {
        paddingHorizontal: 18,
        marginBottom: 12,
    },
    title: {
        color: "#18233A",
        fontSize: 20,
        fontWeight: "800",
    },
    subtitle: {
        marginTop: 3,
        color: "#7D8698",
        fontSize: 12,
    },
    list: {
        paddingHorizontal: 18,
        gap: 10,
    },
    card: {
        width: 158,
        height: 148,
        borderRadius: 16,
    },
    pressed: {
        opacity: 0.8,
    },
    gradient: {
        flex: 1,
        padding: 14,
        borderRadius: 16,
    },
    cardHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    iconContainer: {
        width: 38,
        height: 38,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.16)",
    },
    cardTitle: {
        marginTop: 10,
        color: "#FFFFFF",
        fontSize: 14,
        fontWeight: "700",
    },
    cardDescription: {
        marginTop: 4,
        color: "#DCD6FF",
        fontSize: 11,
        lineHeight: 15,
    },
    state: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 18,
    },
    stateText: {
        color: "#7D8698",
        fontSize: 12,
        paddingHorizontal: 18,
    },
    error: {
        color: "#A04444",
        fontSize: 12,
        paddingHorizontal: 18,
    },
});
