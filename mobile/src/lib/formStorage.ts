import AsyncStorage from '@react-native-async-storage/async-storage';
import {randomUUID} from 'expo-crypto';
import {createChunkStorage} from './offlineForms.mjs';
// Immutable chunks avoid Android's per-row cursor limit for photos/signatures.
// Switch the manifest only once all chunks are durable; failures retain the old copy.
export const formStorage=createChunkStorage(AsyncStorage,randomUUID);
