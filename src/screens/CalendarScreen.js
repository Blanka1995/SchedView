// src/screens/CalendarScreen.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Calendar } from "react-native-calendars";
import {
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  deleteDoc,
  doc,
  Timestamp,
} from "firebase/firestore";
import { Swipeable } from "react-native-gesture-handler";
import Icon from "react-native-vector-icons/FontAwesome";
import { auth, db } from "../firebase/firebase";
import { useTheme } from "../context/ThemeContext";
import NavBar from "../components/NavBar";
import LinearGradient from 'react-native-linear-gradient';
import notifee, { TriggerType } from '@notifee/react-native';

export default function CalendarScreen() {
  const { theme } = useTheme();
  const user = auth.currentUser;

  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [interviews, setInterviews] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({ position: "", company: "", time: "" });
  const [reminderOffset, setReminderOffset] = useState(60);
  const [reminderEnabled, setReminderEnabled] = useState(true);

  // 🔹 Load user's interviews in real-time
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "interviews"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setInterviews(data);
      },
      (error) => {
        if (error.code === "permission-denied") {
          console.log("Firestore listener stopped due to logout or missing permissions.");
        } else {
          console.error("Firestore listener error:", error);
        }
      }
    );

    return () => {
      console.log("🧹 Cleaning up listener");
      unsubscribe();
      setInterviews([]);
    };
  }, [user]);

  // 🔹 Schedule Notifee reminder
  const scheduleInterviewReminder = async (interviewId, title, company, date, offsetMinutes) => {
    const interviewDateTime = new Date(date);
    const triggerDate = new Date(interviewDateTime.getTime() - offsetMinutes * 60000);

    if (triggerDate < new Date()) {
      console.log('Reminder time already passed, skipping notification');
      return;
    }

    await notifee.createChannel({
      id: 'interview-reminders',
      name: 'Interview Reminders',
    });

    await notifee.createTriggerNotification(
      {
        id: interviewId,
        title: 'Upcoming Interview',
        body: `${title} @ ${company}`,
        android: {
          channelId: 'interview-reminders',
          smallIcon: 'ic_launcher',
        },
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp: triggerDate.getTime(),
        alarmManager: true,
      }
    );

    console.log('✅ Scheduled reminder for', title, '@', company, 'at', triggerDate);
  };

  // 🔹 Save new interview
  const handleAddInterview = async () => {
    if (!form.position.trim()) {
      Alert.alert("Missing Info", "Please enter a job position.");
      return;
    }
    if (!form.company.trim()) {
      Alert.alert("Missing Info", "Please enter a company name.");
      return;
    }
    if (!selectedDate || isNaN(new Date(selectedDate).getTime())) {
      Alert.alert("Missing Info", "Please select a valid date on the calendar.");
      return;
    }

    try {
      let hour = 9, minute = 0;
      if (form.time && /^\d{1,2}:\d{2}$/.test(form.time)) {
        [hour, minute] = form.time.split(":").map(Number);
      }

      // ✅ FIX: Safe local datetime (prevents UTC issues)
      const [year, month, day] = selectedDate.split('-').map(Number);

      const interviewDateTime = new Date(
        year,
        month - 1, // JS months are 0-based
        day,
        hour,
        minute,
        0,
        0
      );

      const docRef = await addDoc(collection(db, "interviews"), {
        userId: user.uid,
        position: form.position.trim(),
        company: form.company.trim(),
        date: selectedDate,
        time: form.time || "",
        interviewAt: Timestamp.fromDate(interviewDateTime),
        reminderEnabled,
        reminderOffsetMinutes: reminderEnabled ? reminderOffset : 0,
        notifiedOnce: false,
        createdAt: new Date().toISOString(),
      });

      // 🔹 Schedule reminder using Notifee
      if (reminderEnabled) {
        await scheduleInterviewReminder(
          docRef.id,
          form.position.trim(),
          form.company.trim(),
          interviewDateTime,
          reminderOffset
        );
      }

      setModalVisible(false);
      setForm({ position: "", company: "", time: "" });
      setReminderEnabled(true);
      setReminderOffset(60);
      Alert.alert("✅ Saved", "Interview added successfully!");
    } catch (err) {
      console.error("Error saving interview:", err);
      Alert.alert("Error", "Could not save interview.");
    }
  };

  // 🔹 Delete interview
  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, "interviews", id));
      await notifee.cancelNotification(id);
      console.log("🗑️ Deleted interview:", id);
    } catch (err) {
      console.error("Error deleting interview:", err);
      Alert.alert("Error", "Could not delete interview.");
    }
  };

  // 🔹 Marked dates
  const markedDates = interviews.reduce((acc, interview) => {
    acc[interview.date] = {
      marked: true,
      dotColor: theme.accent,
      selected: interview.date === selectedDate,
      selectedColor: theme.accent,
    };
    return acc;
  }, {});
  if (selectedDate) {
    markedDates[selectedDate] = {
      ...(markedDates[selectedDate] || {}),
      selected: true,
      selectedColor: theme.accent,
    };
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.content}>
        <Text style={[styles.header, { color: theme.text }]}>Interview Calendar</Text>

        {/* 📅 Calendar */}
        <Calendar
          key={theme.mode}
          onDayPress={(day) => setSelectedDate(day.dateString)}
          markedDates={markedDates}
          theme={{
            backgroundColor: theme.background,
            calendarBackground: theme.background,
            dayTextColor: theme.text,
            monthTextColor: theme.text,
            todayTextColor: theme.accent,
            arrowColor: theme.accent,
          }}
        />

        {/* 📋 Interviews for selected date */}
        {selectedDate && (
          <View style={styles.listContainer}>
            <Text style={[styles.subHeader, { color: theme.text }]}>
              {interviews.filter((i) => i.date === selectedDate).length > 0
                ? "Scheduled Interviews"
                : "No interviews this day."}
            </Text>

            {interviews
              .filter((i) => i.date === selectedDate)
              .map((item) => (
                <Swipeable
                  key={item.id}
                  renderRightActions={() => (
                    <View style={styles.deleteBox}>
                      <Icon name="trash" size={22} color="#fff" />
                    </View>
                  )}
                  onSwipeableOpen={() => handleDelete(item.id)}
                >
                  {theme.isDark ? (
                    <LinearGradient
                      colors={['#374151', '#111827']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.interviewCardGradient}
                    >
                      <Text style={[styles.interviewTitle, { color: '#fff' }]}>
                        {item.position} @ {item.company}
                      </Text>
                      <Text style={{ color: '#D1D5DB' }}>{item.time || 'No time set'}</Text>
                      {item.reminderEnabled && (
                        <Text style={{ color: '#D1D5DB' }}>
                          🔔 Reminder{' '}
                          {item.reminderOffsetMinutes >= 60
                            ? item.reminderOffsetMinutes === 1440
                              ? '1 day before'
                              : `${item.reminderOffsetMinutes / 60} hour before`
                            : `${item.reminderOffsetMinutes} min before`}
                        </Text>
                      )}
                    </LinearGradient>
                  ) : (
                    <View
                      style={[
                        styles.interviewCardLight,
                        { backgroundColor: theme.card, borderColor: theme.border },
                      ]}
                    >
                      <Text style={[styles.interviewTitle, { color: theme.text }]}>
                        {item.position} @ {item.company}
                      </Text>
                      <Text style={{ color: theme.textSecondary }}>{item.time || 'No time set'}</Text>
                      {item.reminderEnabled && (
                        <Text style={{ color: theme.textSecondary }}>
                          🔔 Reminder{' '}
                          {item.reminderOffsetMinutes >= 60
                            ? item.reminderOffsetMinutes === 1440
                              ? '1 day before'
                              : `${item.reminderOffsetMinutes / 60} hour before`
                            : `${item.reminderOffsetMinutes} min before`}
                        </Text>
                      )}
                    </View>
                  )}
                </Swipeable>
              ))}
          </View>
        )}
      </View>

      {/* ➕ Floating Add Button */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme.accent }]}
        onPress={() => setModalVisible(true)}
      >
        <Text style={styles.fabText}>＋</Text>
      </TouchableOpacity>

      {/* 🪟 Add Interview Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Add Interview</Text>

            <TextInput
              style={[styles.input, { backgroundColor: theme.input, color: theme.text }]}
              placeholder="Position"
              placeholderTextColor={theme.placeholder}
              value={form.position}
              onChangeText={(t) => setForm({ ...form, position: t })}
            />
            <TextInput
              style={[styles.input, { backgroundColor: theme.input, color: theme.text }]}
              placeholder="Company"
              placeholderTextColor={theme.placeholder}
              value={form.company}
              onChangeText={(t) => setForm({ ...form, company: t })}
            />
            <TextInput
              style={[styles.input, { backgroundColor: theme.input, color: theme.text }]}
              placeholder="Time (e.g. 14:30)"
              placeholderTextColor={theme.placeholder}
              value={form.time}
              onChangeText={(t) => setForm({ ...form, time: t })}
            />

            <Text style={[styles.modalTitle, { color: theme.text }]}>Reminder</Text>
            <View style={{ marginBottom: 10 }}>
              <TouchableOpacity
                style={{ flexDirection: "row", alignItems: "center", marginBottom: 5 }}
                onPress={() => setReminderEnabled(!reminderEnabled)}
              >
                <Icon
                  name={reminderEnabled ? "check-square" : "square-o"}
                  size={20}
                  color={theme.accent}
                  style={{ marginRight: 8 }}
                />
                <Text style={{ color: theme.text }}>Enable Reminder</Text>
              </TouchableOpacity>

              {reminderEnabled && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 5 }}>
                  {[15, 30, 60, 1440].map((min) => (
                    <TouchableOpacity
                      key={min}
                      onPress={() => setReminderOffset(min)}
                      style={{
                        backgroundColor: reminderOffset === min ? theme.accent : theme.input,
                        padding: 8,
                        borderRadius: 6,
                        marginRight: 6,
                        marginBottom: 6,
                      }}
                    >
                      <Text style={{ color: theme.text }}>
                        {min >= 60 ? (min === 1440 ? "1 day" : `${min / 60} hour`) : `${min} min`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={[styles.modalButton, { backgroundColor: "#aaa" }]}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleAddInterview}
                style={[styles.modalButton, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.modalButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Bottom Navigation */}
      <NavBar theme={theme} />
    </SafeAreaView>
  );
}

// Styles remain exactly the same as your previous code
const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 10 },
  header: { fontSize: 22, fontWeight: "700", marginVertical: 20, textAlign: "center" },
  subHeader: { fontSize: 18, marginVertical: 10 },
  listContainer: { marginTop: 10 },
  interviewCard: { padding: 15, borderRadius: 10, marginVertical: 5, borderWidth: 1 },
  interviewCardGradient: { borderRadius: 12, padding: 15, marginVertical: 5, marginHorizontal: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 3 },
  interviewCardLight: { borderRadius: 12, padding: 15, marginVertical: 6, marginHorizontal: 0, borderWidth: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 1 },
  deleteBox: { justifyContent: "center", alignItems: "center", width: 80, backgroundColor: "#dc2626", borderRadius: 10, marginVertical: 5 },
  interviewTitle: { fontSize: 16, fontWeight: "600" },
  fab: { position: "absolute", bottom: 100, right: 25, width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", elevation: 5, shadowColor: "#000000ff", shadowOpacity: 0.3, shadowOffset: { width: 0, height: 2 } },
  fabText: { color: "#fff", fontSize: 30, marginBottom: 3 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center" },
  modalContent: { width: "85%", borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 20, fontWeight: "600", marginBottom: 10 },
  input: { borderRadius: 8, padding: 10, marginBottom: 12 },
  modalButtons: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  modalButton: { flex: 1, padding: 12, marginHorizontal: 5, borderRadius: 8 },
  modalButtonText: { color: "#fff", textAlign: "center", fontWeight: "600", fontsize: 16 },
});