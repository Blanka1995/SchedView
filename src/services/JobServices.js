import { auth } from '../firebase';
import { signOut } from 'firebase/auth';

export const handleLogout = (navigation) => {
  signOut(auth)
    .then(() => navigation.replace('Login'))
    .catch(() => alert('Error logging out'));
};

export const addDummyJobService = () => {
  return {
    id: Math.random().toString(),
    company: 'Example Corp',
    position: 'Frontend Developer',
    dateApplied: new Date().toLocaleDateString(),
    status: 'Applied',
  };
};
