"use client";

import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';

const DEFAULT_TITLE_LINE_1 = "Launch Partners For";
const DEFAULT_TITLE_LINE_2_PREFIX = "Industry Leaders in";
const DEFAULT_ROTATING_WORDS = ["SaaS.", "AI.", "Fintech."];
const DEFAULT_DESCRIPTION = "High-converting motion design, product demos, and brand films crafted for high-growth tech companies.";

const wordUpBlurVariants = {
  hidden: {
    y: 26,
    opacity: 0,
    filter: 'blur(12px)',
  },
  visible: {
    y: 0,
    opacity: 1,
    filter: 'blur(0px)',
    transition: {
      duration: 0.65,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  exit: {
    y: -22,
    opacity: 0,
    filter: 'blur(10px)',
    transition: {
      duration: 0.38,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

export default function Hero({ onOpenModal }) {
  const [wordIndex, setWordIndex] = useState(0);
  const [titleLine1, setTitleLine1] = useState(DEFAULT_TITLE_LINE_1);
  const [titleLine2Prefix, setTitleLine2Prefix] = useState(DEFAULT_TITLE_LINE_2_PREFIX);
  const [rotatingWords, setRotatingWords] = useState(DEFAULT_ROTATING_WORDS);
  const [description, setDescription] = useState(DEFAULT_DESCRIPTION);

  // Listen for live Homepage Hero content from Firestore
  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'settings', 'hero'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (typeof data.titleLine1 === 'string') {
          setTitleLine1(data.titleLine1);
        }
        if (typeof data.titleLine2Prefix === 'string') {
          setTitleLine2Prefix(data.titleLine2Prefix);
        }
        if (Array.isArray(data.rotatingWords)) {
          const cleaned = data.rotatingWords.map((w) => String(w).trim()).filter(Boolean);
          setRotatingWords(cleaned);
          setWordIndex(0);
        }
        if (typeof data.description === 'string') {
          setDescription(data.description);
        }
      }
    }, (err) => {
      console.warn("Could not load hero content settings:", err);
    });

    return () => unsubscribe();
  }, []);

  // Automatically cycle rotating words every 5 seconds
  useEffect(() => {
    if (rotatingWords.length <= 1) return;
    const timer = setInterval(() => {
      setWordIndex((prev) => (prev + 1) % rotatingWords.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [rotatingWords]);

  const currentWord = rotatingWords.length > 0 ? rotatingWords[wordIndex % rotatingWords.length] : '';

  const handleViewWorkClick = (e) => {
    e.preventDefault();
    const workSection = document.getElementById('work');
    if (workSection) {
      const navOffset = 90;
      const elementPosition = workSection.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - navOffset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  return (
    <section id="home" className="hero-section">
      <div className="hero-content">
        {/* Main Headline */}
        <motion.h1
          className="hero-title"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="hero-title-line">{titleLine1}</span>
          <span className="hero-title-line hero-title-line-accent">
            <span className="for-text">{titleLine2Prefix}{titleLine2Prefix && currentWord ? ' ' : ''}</span>
            {currentWord && (
              <span className="rotating-word-container">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={currentWord}
                    variants={wordUpBlurVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className="rotating-word"
                  >
                    {currentWord}
                  </motion.span>
                </AnimatePresence>
              </span>
            )}
          </span>
        </motion.h1>

        {/* Clean, centered description */}
        <motion.p
          className="hero-description"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {description}
        </motion.p>

        {/* Action Buttons */}
        <motion.div
          className="hero-actions"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
        >
          <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.96 }}>
            <Link href="/start-project" className="cta-button primary-cta hero-btn">
              Book your project
            </Link>
          </motion.div>

          <motion.a
            href="#work"
            whileHover={{ scale: 1.04, y: -2 }}
            whileTap={{ scale: 0.96 }}
            className="cta-button secondary-cta hero-btn"
            onClick={handleViewWorkClick}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ marginRight: '8px' }}>
              <polygon points="5 3 19 12 5 21 5 3"></polygon>
            </svg>
            View our work
          </motion.a>
        </motion.div>
      </div>
    </section>
  );
}
