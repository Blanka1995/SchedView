import { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Modal,
  Pressable,
  TextInput,
  Alert,
  Platform,
  Linking,
  ActionSheetIOS,
} from 'react-native';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  updateDoc,
  doc,
  deleteDoc,
  getDoc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import dayjs from 'dayjs';
import DateTimePicker from '@react-native-community/datetimepicker';
import TopNavBar from '../components/TopNavBar';
import NavBar from '../components/NavBar';
import dashboardStyles from '../styles/DashboardStyles';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { auth, db } from '../firebase/firebase';
import { useTheme } from '../context/ThemeContext';
import LinearGradient from 'react-native-linear-gradient';

// ✅ Ensure user Firestore document exists
const ensureUserDoc = async (db, auth) => {
  const user = auth.currentUser;
  if (!user) return;

  const userRef = doc(db, 'users', user.uid);
  const userDoc = await getDoc(userRef);

  if (!userDoc.exists()) {
    await setDoc(userRef, {
      email: user.email || '',
      createdAt: new Date().toISOString(),
      gmailConnected: false,
      aiParsingConsent: false,
    });
    console.log('✅ Created Firestore doc for user:', user.uid);
  } else {
    console.log('ℹ️ User doc already exists:', user.uid);
  }
};

// ✅ MAIN COMPONENT
export default function DashboardScreen({ navigation }) {
  const { theme } = useTheme();
  const isDark = theme?.mode === 'dark';
  const [jobs, setJobs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(null);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [addJobModalVisible, setAddJobModalVisible] = useState(false);
  const [newPosition, setNewPosition] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newPlatform, setNewPlatform] = useState('');
  const [newDateApplied, setNewDateApplied] = useState('');
  const [newStatus, setNewStatus] = useState('Applied');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [newJobUrl, setNewJobUrl] = useState('');
  const [editJobModalVisible, setEditJobModalVisible] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [editedCompany, setEditedCompany] = useState('');
  const [editedPosition, setEditedPosition] = useState('');
  const [editedPlatform, setEditedPlatform] = useState('');
  const [editedUrl, setEditedUrl] = useState('');

  // === Gradient colors for job statuses ===
  const STATUS_GRADIENTS = {
    Applied: ['#1E3A8A', '#0F766E'],
    Interview: ['#15803D', '#1E40AF'],
    Declined: ['#7F1D1D', '#1E3A8A'],
    'Job Closed': ['#374151', '#111827'],
    Default: ['#3730A3', '#0369A1'],
  };
  const getGrad = (status) => STATUS_GRADIENTS[status] || STATUS_GRADIENTS.Default;
  // === Firestore listener & auto-fetch on load ===
  useEffect(() => {
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;

    ensureUserDoc(db, auth).then(() => {
    });

    const q = query(collection(db, 'jobs'), where('userId', '==', userId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const jobsData = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setJobs(jobsData);
    });

    return () => unsubscribe();
  }, [auth.currentUser]);

  // === Add new job manually ===
  const addNewJob = async () => {
    if (!newPosition || !newCompany || !newPlatform || !newDateApplied) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const newJob = {
      position: newPosition,
      company: newCompany,
      platform: newPlatform,
      dateApplied: newDateApplied,
      status: newStatus,
      jobUrl: newJobUrl || null,
      userId: auth.currentUser?.uid,
    };

    try {
      await addDoc(collection(db, 'jobs'), newJob);
      setNewPosition('');
      setNewCompany('');
      setNewPlatform('');
      setNewJobUrl('');
      setNewDateApplied('');
      setNewStatus('Applied');
      setAddJobModalVisible(false);
    } catch (error) {
      console.log('Error adding job:', error);
      Alert.alert('Error', 'Failed to save job. Please try again.');
    }
  };

  // === Update job status ===
  const openStatusFilter = async (job) => {
    const statuses = ['Applied', 'Interview', 'Declined', 'Job Closed'];
    const currentIndex = statuses.indexOf(job.status);
    const nextStatus = statuses[(currentIndex + 1) % statuses.length];

    try {
      const jobRef = doc(db, 'jobs', job.id);
      await updateDoc(jobRef, { status: nextStatus });
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: nextStatus } : j)));
    } catch (error) {
      console.log('Error updating status:', error);
      Alert.alert('Error', 'Failed to update job status.');
    }
  };

  // === Delete job ===
  const handleDeleteJob = async (jobId) => {
    try {
      await deleteDoc(doc(db, 'jobs', jobId));
      setJobs((prevJobs) => prevJobs.filter((job) => job.id !== jobId));
    } catch (error) {
      console.error('Error deleting job:', error);
      Alert.alert('Error', 'Failed to delete job. Please try again.');
    }
  };

  // === Filtered jobs ===
  const filteredJobs = jobs
    .filter((job) => {
      const matchesSearch =
        !searchQuery ||
        job.position.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.platform.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.status.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter ? job.status === statusFilter : true;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => new Date(b.dateApplied) - new Date(a.dateApplied));

  const openJobLink = (url) => {
    if (!url) {
      Alert.alert('No Link', 'This job does not have a saved URL.');
      return;
    }

    let formattedUrl = url.trim();
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = 'https://' + formattedUrl;
    }

    Linking.openURL(formattedUrl).catch(() =>
      Alert.alert('Error', 'Could not open job link.')
    );
  };

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'Applied':
        return { backgroundColor: '#4f46e5' };
      case 'Interview':
        return { backgroundColor: '#16a34a' };
      case 'Declined':
        return { backgroundColor: '#dc2626' };
      default:
        return { backgroundColor: '#888' };
    }
  };

  const renderJob = ({ item }) => {
    const gradColors = getGrad(item.status);

    return (
      <View
        style={[
          dashboardStyles.jobCard,
          isDark && dashboardStyles.jobCardDarkTransparent,
        ]}
      >
        {isDark && (
          <LinearGradient
            colors={gradColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={dashboardStyles.gradientBackground}
          />
        )}

        <View style={dashboardStyles.jobCardTopRow}>
          <TouchableOpacity onPress={() => openJobLink(item.jobUrl)} style={{ flex: 1 }}>
            <Text
              style={[
                dashboardStyles.jobTitle,
                isDark && dashboardStyles.jobTitleDark,
              ]}
            >
              {item.position} @ {item.company}
            </Text>
            <Text
              style={[
                dashboardStyles.jobDetails,
                isDark && dashboardStyles.jobDetailsDark,
              ]}
            >
              Platform: {item.platform}
            </Text>
            <Text
              style={[
                dashboardStyles.jobDetails,
                isDark && dashboardStyles.jobDetailsDark,
              ]}
            >
              Date Applied:{' '}
              {item.dateApplied?.toDate
                ? item.dateApplied.toDate().toLocaleDateString()
                : item.dateApplied}
            </Text>
          </TouchableOpacity>

          <View style={dashboardStyles.topRightIcons}>
            <TouchableOpacity onPress={() => openMoreMenu(item)}>
              <MaterialIcons
                name="more-vert"
                size={24}
                color={isDark ? '#D1D5DB' : '#222'}
              />
            </TouchableOpacity>

            <View style={dashboardStyles.statusRow}>
              <View
                style={[dashboardStyles.statusBadge, getStatusBadgeStyle(item.status)]}
              >
                <Text style={dashboardStyles.statusText}>{item.status}</Text>
              </View>

              <TouchableOpacity
                onPress={() => openStatusFilter(item)}
                style={{ marginLeft: 6 }}
              >
                <MaterialIcons
                  name="swap-horiz"
                  size={22}
                  color={isDark ? '#D1D5DB' : '#222'}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const openMoreMenu = (job) => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Edit', 'Delete Job'],
          destructiveButtonIndex: 2,
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) openEditJobModal(job);
          else if (buttonIndex === 2) handleDeleteJob(job.id);
        }
      );
    } else {
      Alert.alert('More Options', '', [
        { text: 'Edit', onPress: () => openEditJobModal(job) },
        { text: 'Delete Job', style: 'destructive', onPress: () => handleDeleteJob(job.id) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  const openEditJobModal = (job) => {
    setEditingJob(job);
    setEditedCompany(job.company || '');
    setEditedPosition(job.position || '');
    setEditedPlatform(job.platform || '');
    setEditedUrl(job.jobUrl || '');
    setEditJobModalVisible(true);
  };

  return (
    <View style={[dashboardStyles.container, { backgroundColor: theme.background }]}>
      <TopNavBar
        userEmail={auth.currentUser?.email || 'User'}
        navigation={navigation}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onFilterPress={() => setFilterModalVisible(true)}
        onAddJobPress={() => setAddJobModalVisible(true)}
        theme={theme}
      />

      <View style={[dashboardStyles.flatListContainer, { backgroundColor: theme.background }]}>
        <FlatList
          data={filteredJobs}
          keyExtractor={(item) => item.id || item.gmailId}
          renderItem={renderJob}
          contentContainerStyle={{ paddingTop: 60, paddingBottom: 120 }}
          ListEmptyComponent={
            <Text style={{ textAlign: 'center', marginTop: 20, color: theme.text }}>
              No jobs found.
            </Text>
          }
        />
      </View>

      <NavBar theme={theme} />

      {/* === Filter Modal === */}
 <Modal
  animationType="slide"
  transparent={true}
  visible={filterModalVisible}
  onRequestClose={() => setFilterModalVisible(false)}
>
  <View style={dashboardStyles.centeredView}>
    <View
      style={[
        dashboardStyles.modalView,
        { backgroundColor: theme.card, borderColor: theme.border }, // dynamic theme
      ]}
    >
      <Text style={[dashboardStyles.modalTitle, { color: theme.text }]}>
        Filter Jobs
      </Text>

      {['All', 'Applied', 'Interview', 'Declined', 'Job Closed'].map((status) => (
        <Pressable
          key={status}
          style={[
            dashboardStyles.optionButton,
            { backgroundColor: theme.input }, // dynamic button bg
          ]}
          onPress={() => {
            setStatusFilter(status === 'All' ? null : status);
            setFilterModalVisible(false);
          }}
        >
          <Text style={[dashboardStyles.optionText, { color: theme.text }]}>
            {status}
          </Text>
        </Pressable>
      ))}
    </View>
  </View>
</Modal>

      {/* === Add Job Modal === */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={addJobModalVisible}
        onRequestClose={() => setAddJobModalVisible(false)}
      >
        <View style={dashboardStyles.centeredView}>
          <View
            style={[
              dashboardStyles.modalView,
              {
                backgroundColor: theme.card,  // 👈 theme-based modal background
                borderColor: theme.border,    // 👈 adds subtle contrast border
              },
            ]}
          >
            <Text style={[dashboardStyles.modalTitle, { color: theme.text }]}>
              Add New Job
            </Text>
            <TextInput
              placeholder="Position"
              value={newPosition}
              onChangeText={setNewPosition}
              style={[
                dashboardStyles.input,
                {
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.isDark ? '#AAAAAA' : '#666666'}
            />

            <TextInput
              placeholder="Company"
              value={newCompany}
              onChangeText={setNewCompany}
              style={[
                dashboardStyles.input,
                {
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.isDark ? '#AAAAAA' : '#666666'}
            />


            <TextInput
              placeholder="Platform"
              value={newPlatform}
              onChangeText={setNewPlatform}
              style={[
                dashboardStyles.input,
                {
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.isDark ? '#AAAAAA' : '#666666'}
            />

            <TextInput
              placeholder="Job URL (optional)"
              value={newJobUrl}
              onChangeText={setNewJobUrl}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                dashboardStyles.input,
                {
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.isDark ? '#AAAAAA' : '#666666'}
            />

            <TouchableOpacity
              onPress={() => setShowDatePicker(true)}
              style={[
                dashboardStyles.input,
                {
                  justifyContent: 'center',
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  borderColor: theme.border,
                },
              ]}
            >
              <Text
                style={{
                  color: newDateApplied
                    ? theme.text // show main text color when date is selected
                    : theme.isDark
                      ? '#AAAAAA' // placeholder-like color for dark mode
                      : '#666666', // placeholder-like color for light mode
                }}
              >
                {newDateApplied
                  ? dayjs(newDateApplied).format('YYYY-MM-DD')
                  : 'Select Date'}
              </Text>
            </TouchableOpacity>


            {showDatePicker && (
              <DateTimePicker
                value={newDateApplied ? new Date(newDateApplied) : new Date()}
                mode="date"
                display="calendar"
                onChange={(event, selectedDate) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (selectedDate) setNewDateApplied(selectedDate);
                }}
              />
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
              <Pressable
                style={[
                  dashboardStyles.button,
                  {
                    backgroundColor: theme.accent, // 💜 purple theme color
                    flex: 1,
                    marginRight: 5,
                  },
                ]}
                onPress={addNewJob}
              >
                <Text style={dashboardStyles.buttonText}>Save</Text>
              </Pressable>

              <Pressable
                style={[
                  dashboardStyles.button,
                  {
                    backgroundColor: theme.isDark ? '#444' : '#aaa', // 🩶 soft gray for both themes
                    flex: 1,
                    marginLeft: 5,
                  },
                ]}
                onPress={() => setAddJobModalVisible(false)}
              >
                <Text style={dashboardStyles.buttonText}>Cancel</Text>
              </Pressable>
            </View>

          </View>
        </View>
      </Modal>

      {/* === Edit Job Modal === */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={editJobModalVisible}
        onRequestClose={() => setEditJobModalVisible(false)}
      >
        <View style={dashboardStyles.centeredView}>
          <View
            style={[
              dashboardStyles.modalView,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={[dashboardStyles.modalTitle, { color: theme.text }]}>
              Edit Job
            </Text>

            <TextInput
              placeholder="Company"
              value={editedCompany}
              onChangeText={setEditedCompany}
              style={[
                dashboardStyles.input,
                {
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.isDark ? '#AAAAAA' : '#666666'}
            />

            <TextInput
              placeholder="Position"
              value={editedPosition}
              onChangeText={setEditedPosition}
              style={[
                dashboardStyles.input,
                {
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.isDark ? '#AAAAAA' : '#666666'}
            />

            <TextInput
              placeholder="Platform"
              value={editedPlatform}
              onChangeText={setEditedPlatform}
              style={[
                dashboardStyles.input,
                {
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.isDark ? '#AAAAAA' : '#666666'}
            />

            <TextInput
              placeholder="Job URL"
              value={editedUrl}
              onChangeText={setEditedUrl}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                dashboardStyles.input,
                {
                  backgroundColor: theme.isDark ? '#2A2A2A' : '#F9FAFB',
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholderTextColor={theme.isDark ? '#AAAAAA' : '#666666'}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
              <Pressable
                style={[
                  dashboardStyles.button,
                  {
                    backgroundColor: theme.accent, // 💜 matches Interview Save
                    flex: 1,
                    marginRight: 5,
                  },
                ]}
                onPress={async () => {
                  if (!editingJob) return;

                  const updates = {};
                  if (editedCompany.trim() && editedCompany !== editingJob.company)
                    updates.company = editedCompany.trim();
                  if (editedPosition.trim() && editedPosition !== editingJob.position)
                    updates.position = editedPosition.trim();
                  if (editedPlatform.trim() && editedPlatform !== editingJob.platform)
                    updates.platform = editedPlatform.trim();
                  if (editedUrl.trim() && editedUrl !== editingJob.jobUrl)
                    updates.jobUrl = editedUrl.trim();

                  if (Object.keys(updates).length === 0) {
                    Alert.alert('No changes', 'You haven’t made any updates.');
                    return;
                  }

                  try {
                    const jobRef = doc(db, 'jobs', editingJob.id);
                    await updateDoc(jobRef, updates);

                    setJobs((prev) =>
                      prev.map((j) =>
                        j.id === editingJob.id ? { ...j, ...updates } : j
                      )
                    );

                    Alert.alert('✅ Success', 'Job updated successfully!');
                    setEditJobModalVisible(false);
                  } catch (error) {
                    console.error('Error updating job details:', error);
                    Alert.alert('Error', 'Failed to update job details. Please try again.');
                  }
                }}
              >
                <Text style={dashboardStyles.buttonText}>Save</Text>
              </Pressable>

              <Pressable
                style={[
                  dashboardStyles.button,
                  {
                    backgroundColor: theme.isDark ? '#444' : '#aaa', // 🩶 matches Interview Cancel
                    flex: 1,
                    marginLeft: 5,
                  },
                ]}
                onPress={() => setEditJobModalVisible(false)}
              >
                <Text style={dashboardStyles.buttonText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
