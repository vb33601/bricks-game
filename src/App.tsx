import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, RotateCcw, Trophy, Heart, Volume2, VolumeX } from 'lucide-react';
import './App.css';

interface Brick {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  points: number;
  hits: number;
  maxHits: number;
}

interface PowerUp {
  x: number;
  y: number;
  type: 'multiball' | 'wider' | 'slow' | 'life';
  active: boolean;
}

interface Ball {
  x: number;
  y: number;
  dx: number;
  dy: number;
  radius: number;
  speed: number;
  active: boolean;
}

const BRICK_COLORS = [
  { color: '#ff6b6b', points: 50, hits: 1 },
  { color: '#feca57', points: 40, hits: 2 },
  { color: '#48dbfb', points: 30, hits: 1 },
  { color: '#ff9ff3', points: 20, hits: 1 },
  { color: '#54a0ff', points: 10, hits: 1 },
];

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const PADDLE_WIDTH = 100;
const PADDLE_HEIGHT = 15;
const BALL_RADIUS = 8;
const BRICK_ROWS = 5;
const BRICK_COLS = 10;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
const [highScore, setHighScore] = useState(() => {
    return parseInt(localStorage.getItem('bricksHighScore') || '0');
  });
  
  const ballsRef = useRef<Ball[]>([]);
  const paddleRef = useRef({ x: CANVAS_WIDTH / 2 - PADDLE_WIDTH / 2, y: CANVAS_HEIGHT - 40 });
  const bricksRef = useRef<Brick[]>([]);
  const powerUpsRef = useRef<PowerUp[]>([]);
  const keysRef = useRef<Set<string>>(new Set());

  const initBricks = useCallback(() => {
    const bricks: Brick[] = [];
    const brickWidth = (CANVAS_WIDTH - 60) / BRICK_COLS;
    const brickHeight = 25;
    
    for (let row = 0; row < BRICK_ROWS; row++) {
      for (let col = 0; col < BRICK_COLS; col++) {
        const brickType = BRICK_COLORS[row % BRICK_COLORS.length];
        bricks.push({
          x: 30 + col * brickWidth,
          y: 60 + row * (brickHeight + 8),
          width: brickWidth - 8,
          height: brickHeight,
          color: brickType.color,
          points: brickType.points * level,
          hits: 0,
          maxHits: brickType.hits + Math.floor(level / 3),
        });
      }
    }
    bricksRef.current = bricks;
  }, [level]);

  const initBalls = useCallback(() => {
    ballsRef.current = [{
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT / 2,
      dx: 4,
      dy: -4,
      radius: BALL_RADIUS,
      speed: 5 + level * 0.5,
      active: true,
    }];
  }, [level]);

  const playSound = useCallback((type: 'hit' | 'paddle' | 'powerup' | 'life' | 'win') => {
    if (!soundEnabled) return;
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    switch (type) {
      case 'hit':
        oscillator.frequency.value = 400;
        gainNode.gain.value = 0.1;
        break;
      case 'paddle':
        oscillator.frequency.value = 300;
        gainNode.gain.value = 0.1;
        break;
      case 'powerup':
        oscillator.frequency.value = 600;
        gainNode.gain.value = 0.15;
        break;
      case 'life':
        oscillator.frequency.value = 200;
        gainNode.gain.value = 0.1;
        break;
      case 'win':
        oscillator.frequency.value = 800;
        gainNode.gain.value = 0.2;
        break;
    }
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.1);
  }, [soundEnabled]);

  const resetGame = useCallback(() => {
    setScore(0);
    setLives(3);
    setLevel(1);
    setGameOver(false);
    setIsPlaying(false);
    setIsPaused(false);
    initBricks();
    initBalls();
    paddleRef.current.x = CANVAS_WIDTH / 2 - PADDLE_WIDTH / 2;
  }, [initBricks, initBalls]);

  const nextLevel = useCallback(() => {
    setLevel(prev => prev + 1);
    initBricks();
    initBalls();
    setIsPlaying(false);
    playSound('win');
  }, [initBricks, initBalls, playSound]);

  useEffect(() => {
    initBricks();
    initBalls();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key);
      if (e.code === 'Space') {
        if (gameOver) {
          resetGame();
        } else {
          setIsPlaying(prev => !prev);
        }
      }
      if (e.code === 'Escape') {
        setIsPaused(prev => !prev);
      }
    };
    
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameOver, resetGame]);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('bricksHighScore', score.toString());
    }
  }, [score, highScore]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gameLoop = () => {
      if (!isPlaying || isPaused) {
        animationRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      // Clear canvas
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Draw background gradient
      const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      gradient.addColorStop(0, '#16213e');
      gradient.addColorStop(1, '#0f3460');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Move paddle
      const paddle = paddleRef.current;
      if (keysRef.current.has('ArrowLeft') || keysRef.current.has('a')) {
        paddle.x = Math.max(10, paddle.x - 8);
      }
      if (keysRef.current.has('ArrowRight') || keysRef.current.has('d')) {
        paddle.x = Math.min(CANVAS_WIDTH - PADDLE_WIDTH - 10, paddle.x + 8);
      }

      // Draw paddle with glow
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#e94560';
      ctx.fillStyle = '#e94560';
      ctx.beginPath();
      ctx.roundRect(paddle.x, paddle.y, PADDLE_WIDTH, PADDLE_HEIGHT, 8);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Draw paddle highlight
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.roundRect(paddle.x, paddle.y, PADDLE_WIDTH, 5, 4);
      ctx.fill();

      // Update and draw balls
      const activeBalls = ballsRef.current.filter(b => b.active);
      
      activeBalls.forEach((ball) => {
        // Move ball
        ball.x += ball.dx * (ball.speed / 5);
        ball.y += ball.dy * (ball.speed / 5);

        // Wall collisions
        if (ball.x - ball.radius < 0 || ball.x + ball.radius > CANVAS_WIDTH) {
          ball.dx = -ball.dx;
          playSound('hit');
        }
        if (ball.y - ball.radius < 0) {
          ball.dy = -ball.dy;
          playSound('hit');
        }

        // Paddle collision
        if (
          ball.y + ball.radius > paddle.y &&
          ball.y - ball.radius < paddle.y + PADDLE_HEIGHT &&
          ball.x > paddle.x &&
          ball.x < paddle.x + PADDLE_WIDTH
        ) {
          ball.dy = -Math.abs(ball.dy);
          const hitPoint = (ball.x - paddle.x) / PADDLE_WIDTH;
          ball.dx = 8 * (hitPoint - 0.5);
          playSound('paddle');
        }

        // Ball out of bounds
        if (ball.y > CANVAS_HEIGHT) {
          if (ballsRef.current.length === 1) {
            ball.active = false;
            setLives(prev => {
              const newLives = prev - 1;
              if (newLives <= 0) {
                setGameOver(true);
                setIsPlaying(false);
              }
              return newLives;
            });
            if (!gameOver) {
              setTimeout(() => initBalls(), 500);
            }
          } else {
            ball.active = false;
          }
        }

        // Draw ball with glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00d9ff';
        ctx.fillStyle = '#00d9ff';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Brick collisions
      let bricksDestroyed = 0;
      bricksRef.current.forEach((brick) => {
        if (brick.hits < brick.maxHits) {
          activeBalls.forEach(ball => {
            if (
              ball.x + ball.radius > brick.x &&
              ball.x - ball.radius < brick.x + brick.width &&
              ball.y + ball.radius > brick.y &&
              ball.y - ball.radius < brick.y + brick.height
            ) {
              ball.dy = -ball.dy;
              brick.hits++;
              
              if (brick.hits >= brick.maxHits) {
                bricksDestroyed++;
                setScore(prev => prev + brick.points);
                playSound('hit');
                
                // Random power-up spawn (10% chance)
                if (Math.random() < 0.1) {
                  const types: PowerUp['type'][] = ['wider', 'slow', 'life'];
                  powerUpsRef.current.push({
                    x: brick.x + brick.width / 2,
                    y: brick.y,
                    type: types[Math.floor(Math.random() * types.length)],
                    active: true,
                  });
                }
              }
            }
          });

          // Draw brick
          const opacity = 1 - (brick.hits / brick.maxHits) * 0.5;
          ctx.globalAlpha = opacity;
          ctx.shadowBlur = 10;
          ctx.shadowColor = brick.color;
          ctx.fillStyle = brick.color;
          ctx.beginPath();
          ctx.roundRect(brick.x, brick.y, brick.width, brick.height, 4);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;

          // Brick highlight
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          ctx.beginPath();
          ctx.roundRect(brick.x, brick.y, brick.width, 4, 2);
          ctx.fill();
        }
      });

      // Check level complete
      const activeBricks = bricksRef.current.filter(b => b.hits < b.maxHits);
      if (activeBricks.length === 0 && !gameOver) {
        nextLevel();
      }

      // Update and draw power-ups
      powerUpsRef.current.forEach((powerUp) => {
        if (!powerUp.active) return;
        
        powerUp.y += 3;
        
        // Check collection
        if (
          powerUp.y > paddle.y &&
          powerUp.y < paddle.y + PADDLE_HEIGHT &&
          powerUp.x > paddle.x &&
          powerUp.x < paddle.x + PADDLE_WIDTH
        ) {
          powerUp.active = false;
          playSound('powerup');
          
          switch (powerUp.type) {
            case 'wider':
              paddleRef.current.x -= 30;
              setTimeout(() => {
                paddleRef.current.x = Math.min(
                  CANVAS_WIDTH - PADDLE_WIDTH - 10,
                  paddleRef.current.x + 30
                );
              }, 10000);
              break;
            case 'slow':
              ballsRef.current.forEach(b => b.speed *= 0.5);
              setTimeout(() => {
                ballsRef.current.forEach(b => b.speed *= 2);
              }, 5000);
              break;
            case 'life':
              setLives(prev => Math.min(prev + 1, 5));
              break;
          }
        }
        
        // Remove if off screen
        if (powerUp.y > CANVAS_HEIGHT) {
          powerUp.active = false;
        }
        
        // Draw power-up
        const colors = {
          wider: '#ff9ff3',
          slow: '#48dbfb',
          life: '#ff6b6b',
          multiball: '#feca57',
        };
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = colors[powerUp.type];
        ctx.fillStyle = colors[powerUp.type];
        ctx.beginPath();
        ctx.arc(powerUp.x, powerUp.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Remove inactive power-ups
      powerUpsRef.current = powerUpsRef.current.filter(p => p.active);

      animationRef.current = requestAnimationFrame(gameLoop);
    };

    animationRef.current = requestAnimationFrame(gameLoop);
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isPlaying, isPaused, gameOver, initBalls, nextLevel, playSound]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex flex-col items-center justify-center p-4">
      <AnimatePresence>
        {!isPlaying && !gameOver && score === 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm"
          >
            <motion.h1
              initial={{ y: -50 }}
              animate={{ y: 0 }}
              className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 mb-8"
            >
              BRICKS
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-white/70 text-xl mb-12"
            >
              Break all the bricks. Don't let the ball fall.
            </motion.p>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsPlaying(true)}
              className="flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-white font-bold text-xl shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 transition-all"
            >
              <Play className="w-6 h-6" />
              START GAME
            </motion.button>
            <p className="text-white/50 mt-6 text-sm">
              Use Arrow Keys or A/D to move • Space to start/pause
            </p>
          </motion.div>
        )}

        {gameOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md"
          >
            <motion.h2
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
              className="text-5xl md:text-7xl font-black text-red-500 mb-4"
            >
              GAME OVER
            </motion.h2>
            <p className="text-white text-2xl mb-2">Final Score: {score}</p>
            <p className="text-white/60 text-lg mb-8">Level Reached: {level}</p>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={resetGame}
              className="flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-green-600 to-teal-600 rounded-full text-white font-bold text-xl"
            >
              <RotateCcw className="w-6 h-6" />
              PLAY AGAIN
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="w-full max-w-4xl flex items-center justify-between mb-4 px-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full">
            <Trophy className="w-5 h-5 text-yellow-400" />
            <span className="text-white font-bold">{score.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full">
            <span className="text-white/60 text-sm">HI</span>
            <span className="text-white font-bold">{highScore.toLocaleString()}</span>
          </div>
        </div>
        
        <div className="text-white/80 font-bold text-xl">Level {level}</div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full">
            <Heart className="w-5 h-5 text-red-400" />
            <span className="text-white font-bold">{lives}</span>
          </div>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors"
          >
            {soundEnabled ? (
              <Volume2 className="w-5 h-5 text-white" />
            ) : (
              <VolumeX className="w-5 h-5 text-white/50" />
            )}
          </button>
        </div>
      </div>

      {/* Game Canvas */}
      <div className="relative rounded-2xl overflow-hidden shadow-2xl shadow-purple-500/20 border-4 border-white/10">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="block max-w-full h-auto"
          style={{ maxHeight: '70vh' }}
        />
        
        {isPaused && isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <Pause className="w-16 h-16 text-white/80" />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4 mt-6">
        <button
          onClick={() => setIsPlaying(!isPlaying)}
          className="flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 rounded-full text-white font-semibold transition-all"
        >
          {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          {isPlaying ? 'PAUSE' : 'RESUME'}
        </button>
        <button
          onClick={resetGame}
          className="flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 rounded-full text-white font-semibold transition-all"
        >
          <RotateCcw className="w-5 h-5" />
          RESET
        </button>
      </div>
    </div>
  );
}
