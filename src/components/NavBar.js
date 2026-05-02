import { View, Text, TouchableOpacity, StyleSheet, Platform } from "react-native";
import Icon from "react-native-vector-icons/FontAwesome";
import { useNavigation } from "@react-navigation/native";
import { getAuth } from "firebase/auth";

export default function NavBar({ theme }) {
  const navigation = useNavigation();
  const auth = getAuth();
  const user = auth.currentUser;

  // Use fallback colors if theme isn’t passed
  const backgroundColor = theme?.card || "#fff";
  const textColor = theme?.text || "#000";
  const iconColor = theme?.text || "#000";
  const borderColor = theme?.border || "#ddd";

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor,
          borderTopColor: borderColor,
          shadowColor: theme?.isDark ? "#000" : "#333",
        },
      ]}
    >
      {/* 🏠 Home */}
      <TouchableOpacity
        style={styles.navButton}
        onPress={() => navigation.navigate("Home")}
      >
        <Icon name="home" size={24} color={iconColor} />
        <Text style={[styles.navText, { color: textColor }]}>Home</Text>
      </TouchableOpacity>

      {/* 💼 Jobs */}
      <TouchableOpacity
        style={styles.navButton}
        onPress={() => navigation.navigate("Jobs")}
      >
        <Icon name="briefcase" size={24} color={iconColor} />
        <Text style={[styles.navText, { color: textColor }]}>Jobs</Text>
      </TouchableOpacity>

      {/* 🗓 Calendar */}
      <TouchableOpacity
        style={styles.navButton}
        onPress={() => navigation.navigate("Calendar")}
      >
        <Icon name="calendar" size={24} color={iconColor} />
        <Text style={[styles.navText, { color: textColor }]}>Calendar</Text>
      </TouchableOpacity>

      {/* 👤 Profile */}
      <TouchableOpacity
        style={styles.navButton}
        onPress={() => navigation.navigate("Profile")}
      >
        <Icon name="user" size={24} color={iconColor} />
        <Text style={[styles.navText, { color: textColor }]}>Profile</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    height: 90,
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 8,
    ...Platform.select({
      ios: { paddingBottom: 10 },
      android: { paddingBottom: 5 },
    }),
  },
  navButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  navText: {
    fontSize: 13,
    marginTop: 2,
    textAlign: "center",
    fontFamily: "Roboto",
    fontWeight: "600",
  },
});
