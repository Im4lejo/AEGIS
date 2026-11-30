import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import usePhysicalPointsViewModel from "../../viewmodels/physicalPoints/usePhysicalPointsViewModel";

function getServiceText(service) {
    if (typeof service === "string") {
        return service;
    }
    return typeof service?.texto === "string" ? service.texto : "";
}

function PointDetails({ point, onClose }) {
    const services = Array.isArray(point.servicios)
        ? point.servicios.map(getServiceText).filter(Boolean)
        : [];

    return (
        <View style={styles.details}>
            <View style={styles.detailsHeading}>
                <View style={styles.registeredBadge}>
                    <Ionicons name="location" size={14} color="#166534" />
                    <Text style={styles.registeredText}>
                        Punto de encuentro registrado
                    </Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Cerrar detalles de ${point.nombre}`}
                    onPress={onClose}
                    hitSlop={8}
                    style={styles.closeButton}
                >
                    <Ionicons name="close" size={19} color="#64748b" />
                </Pressable>
            </View>
            <Text style={styles.detailsTitle}>{point.nombre}</Text>
            {point.direccion ? (
                <View style={styles.detailRow}>
                    <Ionicons
                        name="navigate-outline"
                        size={17}
                        color="#64748b"
                    />
                    <Text style={styles.detailText}>{point.direccion}</Text>
                </View>
            ) : null}
            {point.ciudad ? (
                <View style={styles.detailRow}>
                    <Ionicons
                        name="business-outline"
                        size={17}
                        color="#64748b"
                    />
                    <Text style={styles.detailText}>{point.ciudad}</Text>
                </View>
            ) : null}
            {point.horario ? (
                <View style={styles.detailRow}>
                    <Ionicons
                        name="time-outline"
                        size={17}
                        color="#64748b"
                    />
                    <Text style={styles.detailText}>
                        <Text style={styles.detailLabel}>Horario: </Text>
                        {point.horario}
                    </Text>
                </View>
            ) : null}
            {services.map((service, index) => (
                <View key={`${point.id}-service-${index}`} style={styles.detailRow}>
                    <Ionicons
                        name="checkmark-circle-outline"
                        size={17}
                        color="#16a34a"
                    />
                    <Text style={styles.detailText}>{service}</Text>
                </View>
            ))}
            <View style={styles.warning}>
                <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color="#92400e"
                />
                <Text style={styles.warningText}>
                    Confirma la dirección y las condiciones del punto antes de
                    desplazarte.
                </Text>
            </View>
        </View>
    );
}

export default function PhysicalPointsView() {
    const {
        city,
        clearCity,
        errorMessage,
        isLoading,
        points,
        retry,
        selectedId,
        toggleSelectedPoint,
        updateCity,
    } = usePhysicalPointsViewModel();

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.heading}>
                    <Text style={styles.eyebrow}>Puntos físicos disponibles</Text>
                    <Text style={styles.title}>Puntos de encuentro</Text>
                    <Text style={styles.subtitle}>
                        Consulta los lugares publicados para coordinar un
                        encuentro seguro.
                    </Text>
                </View>

                <View style={styles.filter}>
                    <Text style={styles.filterLabel}>Ciudad</Text>
                    <View style={styles.searchBox}>
                        <Ionicons
                            name="search-outline"
                            size={18}
                            color="#64748b"
                        />
                        <TextInput
                            accessibilityLabel="Filtrar puntos por ciudad"
                            autoCapitalize="words"
                            onChangeText={updateCity}
                            placeholder="Escribe una ciudad"
                            placeholderTextColor="#94a3b8"
                            returnKeyType="search"
                            style={styles.searchInput}
                            value={city}
                        />
                        {city ? (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Limpiar ciudad"
                                onPress={clearCity}
                                hitSlop={8}
                            >
                                <Ionicons
                                    name="close-circle"
                                    size={18}
                                    color="#8792a3"
                                />
                            </Pressable>
                        ) : null}
                    </View>
                </View>

                <View style={styles.sectionHeading}>
                    <Text style={styles.sectionTitle}>Puntos registrados</Text>
                    {!isLoading ? (
                        <Text style={styles.count}>
                            {points.length} {points.length === 1 ? "punto" : "puntos"}
                        </Text>
                    ) : null}
                </View>

                {isLoading ? (
                    <View style={styles.stateCard}>
                        <ActivityIndicator color="#317df8" />
                        <Text style={styles.stateText}>Cargando puntos...</Text>
                    </View>
                ) : errorMessage && points.length === 0 ? (
                    <View style={styles.stateCard}>
                        <Ionicons
                            name="alert-circle-outline"
                            size={30}
                            color="#b42318"
                        />
                        <Text accessibilityRole="alert" style={styles.errorText}>
                            {errorMessage}
                        </Text>
                        <Pressable
                            accessibilityRole="button"
                            onPress={retry}
                            style={styles.retryButton}
                        >
                            <Text style={styles.retryText}>Reintentar</Text>
                        </Pressable>
                    </View>
                ) : points.length === 0 ? (
                    <View style={styles.stateCard}>
                        <Ionicons
                            name="location-outline"
                            size={30}
                            color="#8792a3"
                        />
                        <Text style={styles.emptyTitle}>
                            No hay puntos registrados
                        </Text>
                        <Text style={styles.stateText}>
                            No encontramos puntos físicos para esta búsqueda.
                        </Text>
                    </View>
                ) : (
                    <View style={styles.pointList}>
                        {errorMessage ? (
                            <Text accessibilityRole="alert" style={styles.updateError}>
                                No se pudo actualizar la lista: {errorMessage}
                            </Text>
                        ) : null}
                        {points.map((point) => {
                            const isSelected =
                                String(selectedId) === String(point.id);

                            return (
                                <View key={String(point.id)} style={styles.pointItem}>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityState={{
                                            expanded: isSelected,
                                        }}
                                        onPress={() =>
                                            toggleSelectedPoint(point.id)
                                        }
                                        style={({ pressed }) => [
                                            styles.pointButton,
                                            isSelected && styles.pointButtonSelected,
                                            pressed && styles.pressed,
                                        ]}
                                    >
                                        <View style={styles.pointCopy}>
                                            <Text style={styles.pointName}>
                                                {point.nombre}
                                            </Text>
                                            {point.direccion ? (
                                                <Text style={styles.pointMeta}>
                                                    {point.direccion}
                                                </Text>
                                            ) : null}
                                            {point.ciudad ? (
                                                <Text style={styles.pointMeta}>
                                                    {point.ciudad}
                                                </Text>
                                            ) : null}
                                        </View>
                                        <Ionicons
                                            name={
                                                isSelected
                                                    ? "chevron-up"
                                                    : "chevron-down"
                                            }
                                            size={19}
                                            color="#64748b"
                                        />
                                    </Pressable>
                                    {isSelected ? (
                                        <PointDetails
                                            point={point}
                                            onClose={() =>
                                                toggleSelectedPoint(point.id)
                                            }
                                        />
                                    ) : null}
                                </View>
                            );
                        })}
                    </View>
                )}

                <View style={styles.mapPlaceholder}>
                    <Ionicons
                        name="map-outline"
                        size={30}
                        color="#64748b"
                    />
                    <Text style={styles.mapTitle}>Mapa no disponible</Text>
                    <Text style={styles.mapDescription}>
                        No se muestran marcadores ni tiempos de ruta porque el
                        servicio de mapas no está configurado.
                    </Text>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: "#f3f5f8",
    },
    content: {
        width: "100%",
        maxWidth: 760,
        alignSelf: "center",
        paddingHorizontal: 16,
        paddingTop: 20,
        paddingBottom: 28,
    },
    heading: {
        marginBottom: 18,
    },
    eyebrow: {
        marginBottom: 4,
        color: "#64748b",
        fontSize: 13,
        fontWeight: "600",
    },
    title: {
        color: "#18233a",
        fontSize: 24,
        fontWeight: "800",
    },
    subtitle: {
        marginTop: 7,
        color: "#64748b",
        fontSize: 14,
        lineHeight: 20,
    },
    filter: {
        marginBottom: 20,
    },
    filterLabel: {
        marginBottom: 7,
        color: "#344159",
        fontSize: 13,
        fontWeight: "700",
    },
    searchBox: {
        minHeight: 46,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: "#d8dee8",
        borderRadius: 12,
        backgroundColor: "#ffffff",
    },
    searchInput: {
        flex: 1,
        minHeight: 44,
        color: "#253148",
        fontSize: 14,
    },
    sectionHeading: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 10,
    },
    sectionTitle: {
        color: "#253148",
        fontSize: 16,
        fontWeight: "800",
    },
    count: {
        color: "#64748b",
        fontSize: 12,
    },
    pointList: {
        gap: 9,
    },
    pointItem: {
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#e2e6ed",
        borderRadius: 13,
        backgroundColor: "#ffffff",
    },
    pointButton: {
        minHeight: 76,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        backgroundColor: "#ffffff",
    },
    pointButtonSelected: {
        backgroundColor: "#eff6ff",
    },
    pressed: {
        opacity: 0.8,
    },
    pointCopy: {
        flex: 1,
        gap: 3,
    },
    pointName: {
        color: "#253148",
        fontSize: 15,
        fontWeight: "700",
    },
    pointMeta: {
        color: "#64748b",
        fontSize: 12,
    },
    details: {
        padding: 14,
        borderTopWidth: 1,
        borderTopColor: "#e2e6ed",
    },
    detailsHeading: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 10,
    },
    registeredBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 6,
        borderRadius: 20,
        backgroundColor: "#dcfce7",
    },
    registeredText: {
        color: "#166534",
        fontSize: 11,
        fontWeight: "700",
    },
    closeButton: {
        padding: 4,
    },
    detailsTitle: {
        marginBottom: 8,
        color: "#18233a",
        fontSize: 18,
        fontWeight: "800",
    },
    detailRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 9,
        paddingVertical: 9,
        borderBottomWidth: 1,
        borderBottomColor: "#eef0f4",
    },
    detailText: {
        flex: 1,
        color: "#344159",
        fontSize: 14,
        lineHeight: 20,
    },
    detailLabel: {
        fontWeight: "700",
    },
    warning: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 8,
        marginTop: 13,
        padding: 11,
        borderRadius: 10,
        backgroundColor: "#fffbeb",
    },
    warningText: {
        flex: 1,
        color: "#92400e",
        fontSize: 12,
        lineHeight: 18,
    },
    stateCard: {
        minHeight: 140,
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        padding: 18,
        borderWidth: 1,
        borderColor: "#e2e6ed",
        borderRadius: 13,
        backgroundColor: "#ffffff",
    },
    stateText: {
        color: "#64748b",
        fontSize: 13,
        textAlign: "center",
        lineHeight: 19,
    },
    errorText: {
        color: "#a04444",
        fontSize: 13,
        textAlign: "center",
        lineHeight: 19,
    },
    emptyTitle: {
        color: "#344159",
        fontSize: 15,
        fontWeight: "700",
    },
    retryButton: {
        minHeight: 40,
        justifyContent: "center",
        paddingHorizontal: 16,
        borderRadius: 10,
        backgroundColor: "#317df8",
    },
    retryText: {
        color: "#ffffff",
        fontSize: 13,
        fontWeight: "700",
    },
    updateError: {
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 9,
        backgroundColor: "#fef2f2",
        color: "#a04444",
        fontSize: 12,
        lineHeight: 17,
    },
    mapPlaceholder: {
        minHeight: 170,
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        marginTop: 18,
        padding: 20,
        borderWidth: 1,
        borderColor: "#e2e6ed",
        borderRadius: 13,
        backgroundColor: "#ffffff",
        textAlign: "center",
    },
    mapTitle: {
        color: "#344159",
        fontSize: 15,
        fontWeight: "700",
    },
    mapDescription: {
        maxWidth: 330,
        color: "#64748b",
        fontSize: 12,
        lineHeight: 18,
        textAlign: "center",
    },
});
