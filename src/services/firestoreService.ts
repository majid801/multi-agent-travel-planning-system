import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  AssistantMessageDoc,
  SavedDestinationDoc,
  TravelMode,
  TravelPlanData,
  TravelReportDoc,
  TripPlanDoc,
  UserProfileDoc,
} from '../types/travel.ts';

function sanitizeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128);
}

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const trimmed = (val ?? fallback).trim();
  return trimmed.slice(0, max);
}

function validCurrency(val: string | undefined): string {
  const clean = (val || 'USD').toUpperCase().replace(/[^A-Z]/g, '');
  return clean.length >= 3 && clean.length <= 6 ? clean : 'USD';
}

export async function ensureUserProfile(user: User): Promise<UserProfileDoc> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileDoc;
    }
    const profilePayload = {
      uid: user.uid,
      email: clampStr(user.email || 'user@example.com', 254),
      displayName: clampStr(user.displayName || 'Traveler', 120),
      ...(user.photoURL ? { photoURL: clampStr(user.photoURL, 500) } : {}),
      homeAirport: '',
      preferredCurrency: 'USD',
      defaultTravelMode: 'solo' as TravelMode,
      theme: 'light' as const,
      interests: ['culture', 'food', 'architecture'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      ...profilePayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfileDoc,
      'displayName' | 'homeAirport' | 'preferredCurrency' | 'defaultTravelMode' | 'theme' | 'interests'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = clampStr(updates.displayName, 120, 'Traveler');
    }
    if (updates.homeAirport !== undefined) {
      payload.homeAirport = clampStr(updates.homeAirport, 16);
    }
    if (updates.preferredCurrency !== undefined) {
      payload.preferredCurrency = validCurrency(updates.preferredCurrency);
    }
    if (updates.defaultTravelMode !== undefined) {
      payload.defaultTravelMode = updates.defaultTravelMode;
    }
    if (updates.theme !== undefined) {
      payload.theme = updates.theme;
    }
    if (updates.interests !== undefined) {
      payload.interests = updates.interests
        .map((s) => clampStr(s, 40))
        .filter(Boolean)
        .slice(0, 12);
    }
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeUserTrips(
  uid: string,
  onData: (trips: TripPlanDoc[]) => void
): Unsubscribe {
  const path = 'trips';
  const q = query(
    collection(db, 'trips'),
    where('userId', '==', uid),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as TripPlanDoc);
      onData(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function createTripPlan(
  uid: string,
  planData: TravelPlanData,
  prompt?: string
): Promise<TripPlanDoc> {
  const tripId = sanitizeId('trip');
  const path = `trips/${tripId}`;
  try {
    const parsed = planData.parsedRequest;
    const destinations =
      parsed.destinations.length > 0
        ? parsed.destinations.map((d) => clampStr(d, 100)).slice(0, 10)
        : [clampStr(parsed.destination, 100, 'Destination')];

    const docPayload = {
      id: tripId,
      userId: uid,
      title: clampStr(parsed.title, 140, 'Planned Trip'),
      destination: clampStr(parsed.destination, 120, destinations[0]),
      destinations,
      origin: clampStr(parsed.origin, 120),
      startDate: clampStr(parsed.startDate, 30),
      endDate: clampStr(parsed.endDate, 30),
      durationDays: Math.max(1, Math.min(60, Math.round(parsed.durationDays))),
      budgetAmount: Math.max(0, Math.min(10000000, Number(parsed.budgetAmount) || 0)),
      currency: validCurrency(parsed.currency),
      travelMode: parsed.travelMode,
      status: 'planned' as const,
      ...(prompt ? { prompt: clampStr(prompt, 2000) } : {}),
      notes: '',
      planData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'trips', tripId), docPayload);
    return {
      ...docPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTripPlan(
  tripId: string,
  updates: Partial<Pick<TripPlanDoc, 'title' | 'notes' | 'planData' | 'budgetAmount' | 'status'>>
): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    const ref = doc(db, 'trips', tripId);
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.title !== undefined) payload.title = clampStr(updates.title, 140, 'Trip');
    if (updates.notes !== undefined) payload.notes = clampStr(updates.notes, 4000);
    if (updates.budgetAmount !== undefined) {
      payload.budgetAmount = Math.max(0, Math.min(10000000, Number(updates.budgetAmount) || 0));
    }
    if (updates.planData !== undefined) payload.planData = updates.planData;
    if (updates.status !== undefined) payload.status = updates.status;
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTripPlan(tripId: string): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await deleteDoc(doc(db, 'trips', tripId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeSavedDestinations(
  uid: string,
  onData: (items: SavedDestinationDoc[]) => void
): Unsubscribe {
  const path = 'savedDestinations';
  const q = query(
    collection(db, 'savedDestinations'),
    where('userId', '==', uid),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as SavedDestinationDoc));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function saveDestinationBookmark(
  uid: string,
  input: {
    name: string;
    country: string;
    summary: string;
    highlights: string[];
    bestSeason?: string;
    imageUrl?: string;
    sourceUrl?: string;
  }
): Promise<SavedDestinationDoc> {
  const destId = sanitizeId('dest');
  const path = `savedDestinations/${destId}`;
  try {
    const payload = {
      id: destId,
      userId: uid,
      name: clampStr(input.name, 120, 'Destination'),
      country: clampStr(input.country, 100, 'International'),
      summary: clampStr(input.summary, 2000, 'Saved travel destination'),
      highlights: input.highlights.map((h) => clampStr(h, 120)).filter(Boolean).slice(0, 10),
      ...(input.bestSeason ? { bestSeason: clampStr(input.bestSeason, 120) } : {}),
      ...(input.imageUrl ? { imageUrl: clampStr(input.imageUrl, 500) } : {}),
      ...(input.sourceUrl ? { sourceUrl: clampStr(input.sourceUrl, 500) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'savedDestinations', destId), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSavedDestination(destId: string): Promise<void> {
  const path = `savedDestinations/${destId}`;
  try {
    await deleteDoc(doc(db, 'savedDestinations', destId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeTravelReports(
  uid: string,
  onData: (items: TravelReportDoc[]) => void
): Unsubscribe {
  const path = 'reports';
  const q = query(
    collection(db, 'reports'),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as TravelReportDoc));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function saveTravelReportRecord(
  uid: string,
  trip: TripPlanDoc
): Promise<TravelReportDoc> {
  const reportId = sanitizeId('rep');
  const path = `reports/${reportId}`;
  try {
    const payload = {
      id: reportId,
      userId: uid,
      tripId: trip.id,
      title: clampStr(`${trip.title} — Complete Report`, 160),
      destination: clampStr(trip.destination, 120),
      durationDays: trip.durationDays,
      estimatedTotal: trip.planData.budgetBreakdown.totalEstimatedCost,
      currency: validCurrency(trip.currency),
      summary: clampStr(trip.planData.reportSummary || trip.planData.destinationResearch.overview, 3000),
      reportSnapshot: trip.planData,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'reports', reportId), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteTravelReport(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeTripMessages(
  uid: string,
  tripId: string,
  onData: (msgs: AssistantMessageDoc[]) => void
): Unsubscribe {
  const path = `trips/${tripId}/assistantMessages`;
  const q = query(
    collection(db, 'trips', tripId, 'assistantMessages'),
    where('userId', '==', uid),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as AssistantMessageDoc));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function appendTripMessage(
  uid: string,
  tripId: string,
  role: 'user' | 'assistant',
  content: string,
  hasProposedUpdate = false
): Promise<void> {
  const msgId = sanitizeId('msg');
  const path = `trips/${tripId}/assistantMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'trips', tripId, 'assistantMessages', msgId), {
      id: msgId,
      tripId,
      userId: uid,
      role,
      content: clampStr(content, 8000, '...'),
      hasProposedUpdate,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
