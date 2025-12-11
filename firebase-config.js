// firebase-config.js

import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

// 1. 한 번만 앱을 초기화
const firebaseConfig = {
  apiKey: "AIzaSyDnikSoxGKvVeypsB4HcTSNnvb7XIO0J80...",
  authDomain: "vr-stepmaster.firebaseapp.com",
  projectId: "vr-stepmaster"
};
const app = initializeApp(firebaseConfig);

// 2. 공용 인스턴스
export const auth = getAuth(app);
export const db = getFirestore(app);

// 3. 로컬(에뮬레이터)일 때만 연결
if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
