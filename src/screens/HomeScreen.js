import { useState, useEffect } from "react";
import { View, Text, StyleSheet, FlatList, Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import LinearGradient from "react-native-linear-gradient";
import { PieChart } from "react-native-chart-kit";
import FontAwesome from "react-native-vector-icons/FontAwesome";
import { auth, db } from "../firebase/firebase";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import NavBar from "../components/NavBar";
import { useTheme } from "../context/ThemeContext"; // ✅ use context theme instead of system

const screenWidth = Dimensions.get("window").width;

export default function HomeScreen() {
  const [jobs, setJobs] = useState([]);
  const [username, setUsername] = useState("User");
  const { theme, toggleTheme } = useTheme();

  // Firestore listener
  useEffect(() => {
    if (!auth.currentUser) return;

    setUsername(auth.currentUser.displayName || "User");
    const q = query(
      collection(db, "jobs"),
      where("userId", "==", auth.currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const jobsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setJobs(jobsData);
    });

    return () => unsubscribe();
  }, []);

  // Calculate counts
  const totalApplied = jobs.length;
  const interviews = jobs.filter((job) => job.status === "Interview").length;
  const rejected = jobs.filter((job) => job.status === "Declined").length;
  const appliedCount = jobs.filter((job) => job.status === "Applied").length;

  // PieChart data
  const chartData = [
    {
      name: "Applied",
      count: appliedCount,
      color: "#4f46e5",
      legendFontColor: theme.text,
      legendFontSize: 14,
    },
    {
      name: "Interview",
      count: interviews,
      color: "#16a34a",
      legendFontColor: theme.text,
      legendFontSize: 14,
    },
    {
      name: "Rejected",
      count: rejected,
      color: "#dc2626",
      legendFontColor: theme.text,
      legendFontSize: 14,
    },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <LinearGradient
        colors={[theme.background, theme.background]} // ✅ consistent for both modes
        style={styles.container}
      >
        {/* Top Home Header */}
        <View style={styles.homeHeader}>
          <View>
            <Text style={[styles.welcome, { color: theme.text }]}>
              Welcome Back 👋
            </Text>
            <Text style={[styles.username, { color: theme.text }]}>
              {username}
            </Text>
          </View>
          <FontAwesome
            name="user-circle"
            size={36}
            color={theme.textSecondary || "#ccc"} // ✅ adjust icon for dark mode
          />
        </View>

        {/* Job list */}
        <FlatList
          data={jobs
            .sort((a, b) => new Date(b.dateApplied) - new Date(a.dateApplied))
            .slice(0, 5)} // 👈 Only show the 5 most recent
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <LinearGradient
              colors={
                theme.mode === "dark"
                  ? ["#1E293B", "#0F172A"] // dark cool gradient
                  : ["#ffffff", "#f9fafb"] // light subtle gradient
              }
              style={[
                styles.jobCard,
                {
                  borderColor:
                    theme.mode === "dark" ? "rgba(148,163,184,0.3)" : theme.border,
                },
              ]}
            >
              <Text style={[styles.jobTitle, { color: theme.text }]}>
                {item.position} @ {item.company}
              </Text>

              <View style={styles.jobMetaRow}>
                <Text
                  style={[
                    styles.jobMeta,
                    { color: theme.mode === "dark" ? "#E5E7EB" : theme.textSecondary },
                  ]}
                >
                  {item.platform}
                  {item.recruiter ? ` • ${item.recruiter}` : ""}
                </Text>

                <View
                  style={[
                    styles.statusBadge,
                    item.status === "Applied" && { backgroundColor: "#4f46e5" },
                    item.status === "Interview" && { backgroundColor: "#16a34a" },
                    item.status === "Declined" && { backgroundColor: "#dc2626" },
                  ]}
                >
                  <Text style={styles.statusText}>{item.status}</Text>
                </View>
              </View>
            </LinearGradient>
          )}
          ListHeaderComponent={
            <>
              {/* Summary Cards */}
              <View style={styles.cardContainer}>
                {/* Total Applied Card */}
                <LinearGradient
                  colors={
                    theme.mode === "dark"
                      ? ["#1E293B", "#334155"] // dark gradient
                      : ["#ffffff", "#f1f5f9"] // light subtle gradient
                  }
                  style={[styles.card, { borderColor: theme.border }]}
                >
                  <Text
                    style={[
                      styles.cardNumber,
                      { color: theme.mode === "dark" ? "#fff" : theme.text },
                    ]}
                  >
                    {totalApplied}
                  </Text>
                  <Text
                    style={[
                      styles.cardLabel,
                      { color: theme.mode === "dark" ? "#E2E8F0" : theme.textSecondary },
                    ]}
                  >
                    Total Applied
                  </Text>
                </LinearGradient>

                {/* Interviews Card */}
                <LinearGradient
                  colors={
                    theme.mode === "dark"
                      ? ["#3730A3", "#2563EB"] // deep indigo gradient for dark mode
                      : ["#4f46e5", "#6366f1"] // vibrant blue gradient for light
                  }
                  style={[styles.card, { borderColor: "transparent" }]}
                >
                  <Text style={[styles.cardNumber, { color: "#fff" }]}>{interviews}</Text>
                  <Text style={[styles.cardLabel, { color: "#fff" }]}>Interviews</Text>
                </LinearGradient>
              </View>

              {/* Pie Chart */}
              <Text
                style={[styles.sectionTitle, { color: theme.text }]}
              >
                Application Status
              </Text>
              <PieChart
                data={chartData}
                width={screenWidth - 40}
                height={220}
                chartConfig={{
                  backgroundGradientFrom: theme.card,
                  backgroundGradientTo: theme.card,
                  color: (opacity = 1) =>
                    theme.isDark
                      ? `rgba(255,255,255,${opacity})`
                      : `rgba(79, 70, 229, ${opacity})`,
                  labelColor: (opacity = 1) =>
                    theme.isDark
                      ? `rgba(255,255,255,${opacity})`
                      : `rgba(0,0,0,${opacity})`,
                }}
                accessor={"count"}
                backgroundColor={"transparent"}
                paddingLeft={"20"}
                absolute
                hasLegend={true}
              />

              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Recent Applications
              </Text>
            </>
          }
          contentContainerStyle={{ paddingBottom: 110 }}
          showsVerticalScrollIndicator={false}
        />

        {/* Bottom NavBar */}
        <NavBar theme={theme} />
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  homeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  welcome: { fontSize: 20, fontWeight: "600" },
  username: { fontSize: 16, marginTop: 2 },
  cardContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 20,
    paddingHorizontal: 20,
  },
  card: {
    flex: 1,
    padding: 20,
    borderRadius: 16,
    marginHorizontal: 5,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
    borderWidth: 1,
  },
  cardNumber: { fontSize: 28, fontWeight: "bold" },
  cardLabel: { fontSize: 14, marginTop: 4 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginVertical: 10,
    paddingHorizontal: 20,
  },
  jobCard: {
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    marginHorizontal: 20,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
  },
  jobTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 6,
  },
  jobMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  jobMeta: { fontSize: 15 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#fff",
  },
});
