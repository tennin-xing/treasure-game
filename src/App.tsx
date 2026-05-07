import { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { toast } from 'sonner@2.0.3';
import { Button } from './components/ui/button';
import { AuthGate } from './components/AuthGate';
import { useAuth } from './lib/auth';
import type { ScoreRow, ScoresMeResponse } from './lib/auth';
import { api } from './lib/api';
import closedChest from './assets/treasure_closed.png';
import treasureChest from './assets/treasure_opened.png';
import skeletonChest from './assets/treasure_opened_skeleton.png';
import keyIcon from './assets/key.png';
import chestOpenSound from './audios/chest_open.mp3';
import evilLaughSound from './audios/chest_open_with_evil_laugh.mp3';

interface Box {
  id: number;
  isOpen: boolean;
  value: number;
}

function relativeTime(unixSeconds: number) {
  const diff = Date.now() / 1000 - unixSeconds;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function App() {
  const { status, user, signOut } = useAuth();
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [score, setScore] = useState(0);
  const [gameEnded, setGameEnded] = useState(false);
  const [best, setBest] = useState<number | null>(null);
  const [recent, setRecent] = useState<ScoreRow[]>([]);

  const initializeGame = useCallback(() => {
    const values = [200, -50, -100];
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    const newBoxes: Box[] = Array.from({ length: 3 }, (_, index) => ({
      id: index,
      isOpen: false,
      value: values[index],
    }));

    setBoxes(newBoxes);
    setScore(0);
    setGameEnded(false);
  }, []);

  // Initialize game automatically when component mounts
  useEffect(() => {
    initializeGame();
  }, [initializeGame]);

  // Reset the game whenever we leave an authenticated/guest session, so signing
  // back in doesn't show a stale Game Over panel from the previous user.
  useEffect(() => {
    if (status === 'unauthenticated') {
      initializeGame();
    }
  }, [status, initializeGame]);

  const refetchHistory = useCallback(async () => {
    if (status !== 'authenticated') return;
    try {
      const data = await api<ScoresMeResponse>('/scores/me');
      setBest(data.best);
      setRecent(data.scores);
    } catch {
      // ignore — will retry on next save
    }
  }, [status]);

  useEffect(() => {
    if (status === 'authenticated') {
      refetchHistory();
    } else {
      setBest(null);
      setRecent([]);
    }
  }, [status, refetchHistory]);

  useEffect(() => {
    if (!gameEnded || status !== 'authenticated') return;
    api('/scores', { method: 'POST', body: { score } })
      .then(() => refetchHistory())
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'unknown error';
        toast.error(`failed to save score: ${message}`);
      });
  }, [gameEnded, status, score, refetchHistory]);

  const openBox = (boxId: number) => {
    if (gameEnded) return;

    setBoxes(prevBoxes => {
      const updatedBoxes = prevBoxes.map(box => {
        if (box.id === boxId && !box.isOpen) {
          new Audio(box.value > 0 ? chestOpenSound : evilLaughSound).play();
          setScore(prev => prev + box.value);
          return { ...box, isOpen: true };
        }
        return box;
      });

      if (updatedBoxes.filter(box => box.isOpen).length >= 2) {
        setGameEnded(true);
      }

      return updatedBoxes;
    });
  };

  const resetGame = () => {
    initializeGame();
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-amber-50 to-amber-100 flex items-center justify-center">
        <div className="text-amber-800 text-xl">Loading…</div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-amber-100 flex flex-col items-center p-8">
      <div className="sticky top-2 z-20 w-full max-w-3xl flex items-center justify-between mb-4 p-3 bg-white/80 backdrop-blur-sm rounded-lg border border-amber-300 shadow-sm">
        {status === 'authenticated' && user ? (
          <>
            <div className="flex items-center gap-3">
              <span className="text-amber-900">Logged in as <strong>@{user.username}</strong></span>
              {best !== null && (
                <span className="px-2 py-1 rounded-md bg-amber-200 text-amber-900 text-sm border border-amber-400">
                  Best: <span className={best >= 0 ? 'text-green-700' : 'text-red-700'}>${best}</span>
                </span>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={signOut}>Sign out</Button>
          </>
        ) : (
          <>
            <span className="text-amber-900">Playing as guest <span className="text-xs text-amber-700">— scores won't be saved</span></span>
            <Button variant="outline" size="sm" onClick={signOut}>Sign in</Button>
          </>
        )}
      </div>

      <div className="text-center mb-8">
        <h1 className="text-4xl mb-4 text-amber-900">🏴‍☠️ Treasure Hunt Game 🏴‍☠️</h1>
        <p className="text-amber-800 mb-4">
          Click on the treasure chests to discover what's inside!
        </p>
        <p className="text-amber-700 text-sm">
          💰 Treasure: +$200 | 💀 Skeleton: -$50 | ☠️ Big Skeleton: -$100 — Pick 2!
        </p>
      </div>

      <div className="mb-8">
        <div className="text-2xl text-center p-4 bg-amber-200/80 backdrop-blur-sm rounded-lg shadow-lg border-2 border-amber-400">
          <span className="text-amber-900">Current Score: </span>
          <span className={`${score >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            ${score}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-8 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {boxes.map((box) => (
              <motion.div
                key={box.id}
                className="flex flex-col items-center"
                style={{ cursor: `url(${keyIcon}) 8 8, pointer` }}
                whileHover={{ scale: box.isOpen ? 1 : 1.05 }}
                whileTap={{ scale: box.isOpen ? 1 : 0.95 }}
                onClick={() => openBox(box.id)}
              >
                <motion.div
                  initial={{ rotateY: 0 }}
                  animate={{
                    rotateY: box.isOpen ? 180 : 0,
                    scale: box.isOpen ? 1.1 : 1
                  }}
                  transition={{
                    duration: 0.6,
                    ease: "easeInOut"
                  }}
                  className="relative"
                >
                  <img
                    src={box.isOpen
                      ? (box.value > 0 ? treasureChest : skeletonChest)
                      : closedChest
                    }
                    alt={box.isOpen
                      ? (box.value > 0 ? "Treasure!" : "Skeleton!")
                      : "Treasure Chest"
                    }
                    className="w-48 h-48 object-contain drop-shadow-lg"
                  />

                  {box.isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3, duration: 0.5 }}
                      className="absolute -top-8 left-1/2 transform -translate-x-1/2"
                    >
                      {box.value > 0 ? (
                        <div className="text-2xl animate-bounce">✨💰✨</div>
                      ) : (
                        <div className="text-2xl animate-pulse">💀👻💀</div>
                      )}
                    </motion.div>
                  )}
                </motion.div>

                <div className="mt-4 text-center">
                  {box.isOpen ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.4, duration: 0.3 }}
                      className={`text-lg p-2 rounded-lg ${
                        box.value > 0
                          ? 'bg-green-100 text-green-800 border border-green-300'
                          : 'bg-red-100 text-red-800 border border-red-300'
                      }`}
                    >
                      {box.value > 0 ? `+$${box.value}` : `-$${Math.abs(box.value)}`}
                    </motion.div>
                  ) : (
                    <div className="text-amber-700 p-2">
                      Click to open!
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
        </div>

        {gameEnded && (
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5, duration: 0.4 }}
            className={`w-48 h-48 rounded-full flex items-center justify-center text-4xl font-bold shadow-lg border-4 ${
              score > 0
                ? 'bg-green-100 text-green-700 border-green-400'
                : score === 0
                ? 'bg-amber-100 text-amber-700 border-amber-400'
                : 'bg-red-100 text-red-700 border-red-400'
            }`}
          >
            {score > 0 ? 'WIN' : score === 0 ? 'TIE' : 'LOSS'}
          </motion.div>
        )}
      </div>

      {gameEnded && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <div className="mb-4 p-6 bg-amber-200/80 backdrop-blur-sm rounded-xl shadow-lg border-2 border-amber-400">
                <h2 className="text-2xl mb-2 text-amber-900">Game Over!</h2>
                <p className="text-lg text-amber-800">
                  Final Score: <span className={`${score >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ${score}
                  </span>
                </p>
                <p className="text-sm text-amber-600 mt-2">
                  {score > 0
                    ? 'Treasure hunter triumphs! 🎉'
                    : score === 0
                    ? 'Broke even — a cursed tie! 😐'
                    : 'The skulls win this round! 💀'}
                </p>
              </div>

              <Button
                onClick={resetGame}
                className="text-lg px-8 py-4 bg-amber-600 hover:bg-amber-700 text-white"
              >
                Play Again
              </Button>
            </motion.div>
          )}

      {status === 'authenticated' && recent.length > 0 && (
        <div className="w-full max-w-md mt-6 p-4 bg-white/60 backdrop-blur-sm rounded-lg border border-amber-300 shadow-sm">
          <h3 className="text-amber-900 mb-2">Recent games</h3>
          <ul className="space-y-1">
            {recent.slice(0, 5).map((row) => (
              <li key={row.id} className="flex justify-between text-sm">
                <span className={row.score >= 0 ? 'text-green-700' : 'text-red-700'}>
                  ${row.score}
                </span>
                <span className="text-amber-700">{relativeTime(row.played_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
