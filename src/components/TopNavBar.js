import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { theme } from '../theme'; // keep your theme import if needed

export default function TopNavBar({
  searchQuery,
  setSearchQuery,
  onFilterPress,
  onAddJobPress,
  theme,
}) {
  const backgroundColor = theme?.card || '#fff';
  const textColor = theme?.text || '#222';
  const inputBg = theme?.isDark ? '#2C2C2C' : '#f0f0f0';
  const placeholderColor = theme?.isDark ? '#aaa' : '#888';
  const accentColor = theme?.accent || '#4f46e5';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor,
          borderBottomColor: theme?.border,
          borderBottomWidth: 1,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={[styles.headerTitle, { color: textColor }]}>
          My Applications
        </Text>
      </View>

      {/* Search Row */}
      <View style={[styles.searchRow, { backgroundColor: inputBg }]}>
        <Icon
          name="search"
          size={22}
          color={placeholderColor}
          style={{ marginRight: 6 }}
        />
        <TextInput
          style={[styles.searchBar, { color: textColor }]}
          placeholder="Search jobs..."
          placeholderTextColor={placeholderColor}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        {/* Filter */}
        <TouchableOpacity onPress={onFilterPress} style={{ marginLeft: 10 }}>
          <Icon name="filter-list" size={26} color={textColor} />
        </TouchableOpacity>

        {/* Add Job */}
        <TouchableOpacity onPress={onAddJobPress} style={{ marginLeft: 10 }}>
          <Icon name="add-circle-outline" size={26} color={accentColor} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
    zIndex: 10,
  },
  headerRow: {
    marginBottom: 15,
    paddingHorizontal: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  searchBar: {
    flex: 1,
    fontSize: 14,
  },
});