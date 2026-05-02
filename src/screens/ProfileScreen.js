import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput,
  Switch,
} from 'react-native';
import { auth, storage } from '../firebase/firebase';
import { signOut, updateProfile } from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useTheme } from '../context/ThemeContext'; // ✅ import theme context

export default function ProfileScreen({ navigation }) {
  const user = auth.currentUser;
  const { theme, toggleTheme } = useTheme(); // ✅ access current theme + toggle
  const isDark = theme?.isDark;

  const [cvUrl, setCvUrl] = useState(null);
  const [name, setName] = useState(user?.displayName || '');
  const [isEditing, setIsEditing] = useState(false);

  const bgColor = theme.background;
  const textColor = theme.text;
  const cardBg = theme.card;
  const borderColor = theme.border;

  // === Save name ===
  const saveName = async () => {
    try {
      await updateProfile(user, { displayName: name });
      setIsEditing(false);
      Alert.alert('Success', 'Name updated!');
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to update name.');
    }
  };

  // === Logout ===
  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigation.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      });
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <Text style={[styles.header, { color: textColor }]}>Profile</Text>

      {/* Theme Toggle */}
      <View style={[styles.themeRow, { borderColor }]}>
        <Text style={[styles.label, { color: textColor }]}>
          {isDark ? 'Dark Mode' : 'Light Mode'}
        </Text>
        <Switch
          value={isDark}
          onValueChange={toggleTheme}
          thumbColor={isDark ? '#818CF8' : '#4f46e5'}
          trackColor={{ false: '#d1d5db', true: '#6366f1' }}
        />
      </View>

      {/* User Info */}
      <View style={[styles.infoBox, { backgroundColor: cardBg }]}>
        <Text style={[styles.label, { color: textColor }]}>Email:</Text>
        <Text style={[styles.value, { color: textColor }]}>{user?.email}</Text>

        <Text style={[styles.label, { color: textColor }]}>Name:</Text>
        <View style={styles.nameRow}>
          <Text style={[styles.value, { color: textColor }]}>{name}</Text>
          {!isEditing && (
            <TouchableOpacity onPress={() => setIsEditing(true)} style={styles.editIcon}>
              <Icon name="edit" size={20} color={textColor} />
            </TouchableOpacity>
          )}
        </View>

        {isEditing && (
          <View style={styles.editRow}>
            <TextInput
              style={[
                styles.input,
                { color: textColor, borderColor, backgroundColor: isDark ? '#2a2a2a' : '#fff' },
              ]}
              value={name}
              onChangeText={setName}
              placeholderTextColor="#888"
            />
            <TouchableOpacity onPress={saveName} style={styles.saveButton}>
              <Text style={styles.saveButtonText}>Save</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Logout */}
      <TouchableOpacity
        style={[
          styles.button,
          {
            backgroundColor: '#DC2626',
            flexDirection: 'row',
            justifyContent: 'center',
          },
        ]}
        onPress={handleLogout}
      >
        <Icon name="logout" size={20} color="#fff" style={{ marginRight: 6 }} />
        <Text style={styles.buttonText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
    paddingTop: 100,
  },
  header: {
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  themeRow: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  infoBox: {
    width: '100%',
    marginBottom: 20,
    padding: 12,
    borderRadius: 10,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  value: {
    fontSize: 16,
    marginBottom: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editIcon: {
    marginLeft: 8,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    flex: 1,
    marginRight: 8,
  },
  saveButton: {
    backgroundColor: '#007bff',
    padding: 10,
    borderRadius: 6,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  button: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  cvLink: {
    fontSize: 12,
    marginBottom: 20,
  },
});
