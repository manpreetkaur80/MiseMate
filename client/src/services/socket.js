import { io } from 'socket.io-client';
import { API_URL } from './api.js';

export const socket = io(new URL(API_URL).origin, { withCredentials: true, autoConnect: false });
