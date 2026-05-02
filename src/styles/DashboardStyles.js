import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  // ========= MAIN LAYOUT ========= //
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 56,
  },

  flatListContainer: {
    flexGrow: 1,
    paddingTop: 20,
    paddingBottom: 120,
  },

  // ========= HEADER ========= //
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 28,
  },

  welcome: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#222',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },

  // ========= CARD BASE (SHARED) ========= //
  jobCard: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
    marginHorizontal: 8,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
    backgroundColor: '#fff', // light mode default
  },

  jobCardDarkTransparent: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.25)', // subtle border
    borderRadius: 12,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
    overflow: 'hidden',
  },

  gradientBackground: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    opacity: 1, // full vivid gradient
    zIndex: -1,
  },

  // ========= CARD TEXT ========= //
  jobTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 2,
    color: '#111',
    fontFamily: 'Roboto',
  },

  jobDetails: {
    fontSize: 13,
    color: '#555',
    marginTop: 2,
    fontFamily: 'Roboto',
  },

  jobTitleDark: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 2,
    color: '#FFFFFF', // bright white title
    fontFamily: 'Roboto',
  },

  jobDetailsDark: {
    fontSize: 13,
    color: '#E5E7EB', // soft white details
    marginTop: 2,
    fontFamily: 'Roboto',
  },

  // ========= COMMON ELEMENTS ========= //
  jobCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  topRightIcons: {
    alignItems: 'flex-end',
  },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },

  statusText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#fff',
  },

  // ========= BUTTONS ========= //
  addJobButton: {
    position: 'absolute',
    bottom: 28,
    right: 28,
    backgroundColor: '#090d14ff',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 36,
    shadowColor: '#050b16ff',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },

  addJobText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
    letterSpacing: 0.5,
  },

  // ========= MODALS ========= //
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },

  modalView: {
    width: '85%',
    borderRadius: 12,
    padding: 20,
    elevation: 5,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },


  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    fontFamily: 'Roboto',
  },

  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 10,
    marginBottom: 10,
    borderRadius: 8,
    fontFamily: 'Roboto',
  },

  button: {
    padding: 12,
    borderRadius: 8,
    marginTop: 10,
    alignItems: 'center',
  },

  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },

  optionButton: {
    paddingVertical: 10,
  },

  optionText: {
    fontSize: 16,
    textAlign: 'center',
    fontFamily: 'Roboto',
  },
});

export default styles;
