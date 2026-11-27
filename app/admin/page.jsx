"use client";

import { useEffect, useState } from 'react';
import { collection, query, orderBy, onSnapshot, deleteDoc, doc, addDoc, setDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { getVideoPosterUrl } from '../../lib/videoOptimizer';
import Link from 'next/link';

export default function AdminDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');

  const [activeTab, setActiveTab] = useState('leads'); // 'leads' or 'works'

  const [leads, setLeads] = useState([]);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [leadFilter, setLeadFilter] = useState('all'); // 'all', 'completed', 'partial'
  const [selectedLead, setSelectedLead] = useState(null);
  const [copiedField, setCopiedField] = useState(null);

  const handleCopy = (text, fieldName) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const [works, setWorks] = useState([]);
  const [loadingWorks, setLoadingWorks] = useState(true);
  const [worksCategoryFilter, setWorksCategoryFilter] = useState('all'); // 'all', 'explainers', 'keynotes', 'vertical'
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);

  const [newWork, setNewWork] = useState({
    title: '',
    category: 'explainers',
    url: ''
  });
  const [isSubmittingWork, setIsSubmittingWork] = useState(false);

  // Slot Notification Badge State
  const DEFAULT_NOTIFICATION_TEXT = "2 slots left for current month";
  const [slotText, setSlotText] = useState(DEFAULT_NOTIFICATION_TEXT);
  const [slotTextInput, setSlotTextInput] = useState(DEFAULT_NOTIFICATION_TEXT);
  const [slotEnabled, setSlotEnabled] = useState(true);
  const [isSavingSlot, setIsSavingSlot] = useState(false);
  const [slotSaveSuccess, setSlotSaveSuccess] = useState(false);

  // Homepage Hero Content State
  const DEFAULT_HERO_TITLE_LINE_1 = "Launch Partners For";
  const DEFAULT_HERO_TITLE_LINE_2_PREFIX = "Industry Leaders in";
  const DEFAULT_HERO_ROTATING_WORDS = "SaaS., AI., Fintech.";
  const DEFAULT_HERO_DESCRIPTION = "High-converting motion design, product demos, and brand films crafted for high-growth tech companies.";

  const [heroTitleLine1, setHeroTitleLine1] = useState(DEFAULT_HERO_TITLE_LINE_1);
  const [heroTitleLine2Prefix, setHeroTitleLine2Prefix] = useState(DEFAULT_HERO_TITLE_LINE_2_PREFIX);
  const [heroRotatingWords, setHeroRotatingWords] = useState(DEFAULT_HERO_ROTATING_WORDS);
  const [heroDescription, setHeroDescription] = useState(DEFAULT_HERO_DESCRIPTION);
  const [isSavingHero, setIsSavingHero] = useState(false);
  const [heroSaveSuccess, setHeroSaveSuccess] = useState(false);

  const ADMIN_PASSWORD = "EXT124";

  const handleLogin = (e) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      setIsAuthenticated(true);
    } else {
      alert("Incorrect password");
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedLead(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    const leadsQ = query(collection(db, 'leads'), orderBy('createdAt', 'desc'));
    const unsubscribeLeads = onSnapshot(leadsQ, (querySnapshot) => {
      const leadsData = [];
      querySnapshot.forEach((doc) => {
        leadsData.push({ id: doc.id, ...doc.data() });
      });
      setLeads(leadsData);
      setLoadingLeads(false);
    });

    const worksQ = query(collection(db, 'works'), orderBy('createdAt', 'desc'));
    const unsubscribeWorks = onSnapshot(worksQ, (querySnapshot) => {
      const worksData = [];
      querySnapshot.forEach((doc) => {
        worksData.push({ id: doc.id, ...doc.data() });
      });
      setWorks(worksData);
      setLoadingWorks(false);
    });

    // Listen for Slot Notification Badge settings
    const notifDocRef = doc(db, 'settings', 'notification');
    const unsubscribeNotif = onSnapshot(notifDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.text !== undefined) {
          setSlotText(data.text);
          setSlotTextInput(data.text);
        }
        if (data.enabled !== undefined) {
          setSlotEnabled(data.enabled);
        }
      } else {
        setSlotText(DEFAULT_NOTIFICATION_TEXT);
        setSlotTextInput(DEFAULT_NOTIFICATION_TEXT);
        setSlotEnabled(true);
      }
    });

    // Listen for Homepage Hero Content settings
    const heroDocRef = doc(db, 'settings', 'hero');
    const unsubscribeHero = onSnapshot(heroDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (typeof data.titleLine1 === 'string') {
          setHeroTitleLine1(data.titleLine1);
        }
        if (typeof data.titleLine2Prefix === 'string') {
          setHeroTitleLine2Prefix(data.titleLine2Prefix);
        }
        if (Array.isArray(data.rotatingWords)) {
          setHeroRotatingWords(data.rotatingWords.join(', '));
        }
        if (typeof data.description === 'string') {
          setHeroDescription(data.description);
        }
      } else {
        setHeroTitleLine1(DEFAULT_HERO_TITLE_LINE_1);
        setHeroTitleLine2Prefix(DEFAULT_HERO_TITLE_LINE_2_PREFIX);
        setHeroRotatingWords(DEFAULT_HERO_ROTATING_WORDS);
        setHeroDescription(DEFAULT_HERO_DESCRIPTION);
      }
    });

    return () => {
      unsubscribeLeads();
      unsubscribeWorks();
      unsubscribeNotif();
      unsubscribeHero();
    };
  }, [isAuthenticated]);

  const handleDeleteLead = async (id) => {
    if (window.confirm("Are you sure you want to delete this lead?")) {
      await deleteDoc(doc(db, 'leads', id));
    }
  };

  const handleDeleteWork = async (id) => {
    if (window.confirm("Are you sure you want to delete this portfolio video?")) {
      await deleteDoc(doc(db, 'works', id));
    }
  };

  // Sort works by custom order (or fallback to createdAt desc)
  const getSortedWorks = (items) => {
    return [...items].sort((a, b) => {
      const orderA = typeof a.order === 'number' ? a.order : (typeof a.orderIndex === 'number' ? a.orderIndex : 9999);
      const orderB = typeof b.order === 'number' ? b.order : (typeof b.orderIndex === 'number' ? b.orderIndex : 9999);
      if (orderA !== orderB) return orderA - orderB;
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
      return timeB - timeA;
    });
  };

  const handleMoveWork = async (index, direction, currentList) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= currentList.length) return;

    setIsUpdatingOrder(true);
    try {
      const newItems = [...currentList];
      const itemToMove = newItems[index];
      newItems.splice(index, 1);
      newItems.splice(targetIndex, 0, itemToMove);

      const batch = writeBatch(db);
      newItems.forEach((item, idx) => {
        const docRef = doc(db, 'works', item.id);
        batch.update(docRef, { order: idx + 1 });
      });

      await batch.commit();
    } catch (err) {
      console.error("Error updating video order:", err);
      alert("Error reordering videos: " + err.message);
    }
    setIsUpdatingOrder(false);
  };

  const handleMakeFront = async (workId, currentList) => {
    setIsUpdatingOrder(true);
    try {
      const targetItem = currentList.find(w => w.id === workId);
      if (!targetItem) return;
      const otherItems = currentList.filter(w => w.id !== workId);
      const reordered = [targetItem, ...otherItems];

      const batch = writeBatch(db);
      reordered.forEach((item, idx) => {
        const docRef = doc(db, 'works', item.id);
        batch.update(docRef, { order: idx + 1 });
      });
      await batch.commit();
    } catch (err) {
      console.error("Error setting front video:", err);
      alert("Error setting front video: " + err.message);
    }
    setIsUpdatingOrder(false);
  };

  const handleAddWork = async (e) => {
    e.preventDefault();
    if (!newWork.title || !newWork.url) return alert("Please fill all fields");

    setIsSubmittingWork(true);
    try {
      await addDoc(collection(db, 'works'), {
        ...newWork,
        order: 1, // Set as front video by default
        createdAt: serverTimestamp()
      });
      setNewWork({ title: '', category: 'explainers', url: '' });
    } catch (err) {
      console.error(err);
      alert("Error adding work");
    }
    setIsSubmittingWork(false);
  };

  const handleSaveSlotNotification = async (e) => {
    e.preventDefault();
    if (!slotTextInput.trim()) return alert("Please enter text for the slot badge");

    setIsSavingSlot(true);
    try {
      await setDoc(doc(db, 'settings', 'notification'), {
        text: slotTextInput.trim(),
        enabled: slotEnabled,
        updatedAt: serverTimestamp()
      }, { merge: true });
      setSlotSaveSuccess(true);
      setTimeout(() => setSlotSaveSuccess(false), 4000);
    } catch (err) {
      console.error(err);
      alert("Error updating slot badge: " + err.message);
    }
    setIsSavingSlot(false);
  };

  const handlePresetSlot = (preset) => {
    setSlotTextInput(preset);
  };

  const handleSaveHeroContent = async (e) => {
    e.preventDefault();
    if (!heroTitleLine1.trim() && !heroTitleLine2Prefix.trim()) {
      return alert("Please enter a main title");
    }
    if (!heroDescription.trim()) {
      return alert("Please enter a homepage tagline/description");
    }

    const parsedRotatingWords = heroRotatingWords
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean);

    setIsSavingHero(true);
    try {
      await setDoc(doc(db, 'settings', 'hero'), {
        titleLine1: heroTitleLine1.trim(),
        titleLine2Prefix: heroTitleLine2Prefix.trim(),
        rotatingWords: parsedRotatingWords,
        description: heroDescription.trim(),
        updatedAt: serverTimestamp()
      }, { merge: true });
      setHeroSaveSuccess(true);
      setTimeout(() => setHeroSaveSuccess(false), 4000);
    } catch (err) {
      console.error(err);
      alert("Error updating homepage content: " + err.message);
    }
    setIsSavingHero(false);
  };

  const handleResetHeroDefaults = () => {
    setHeroTitleLine1(DEFAULT_HERO_TITLE_LINE_1);
    setHeroTitleLine2Prefix(DEFAULT_HERO_TITLE_LINE_2_PREFIX);
    setHeroRotatingWords(DEFAULT_HERO_ROTATING_WORDS);
    setHeroDescription(DEFAULT_HERO_DESCRIPTION);
  };

  if (!isAuthenticated) {
    return (
      <div className="admin-login-container">
        <div className="admin-login-box glass">
          <h2>Admin Dashboard</h2>
          <p>Please enter the master password to view leads.</p>
          <form onSubmit={handleLogin}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter Password"
              className="admin-input"
            />
            <button type="submit" className="cta-button primary-cta">Login</button>
          </form>
          <Link href="/" className="back-link">← Back to Site</Link>
        </div>
      </div>
    );
  }

  const completedLeadsCount = leads.filter(l => l.isCompleted !== false && l.status !== 'Incomplete').length;
  const partialLeadsCount = leads.filter(l => l.isCompleted === false || l.status === 'Incomplete').length;

  const filteredLeads = leads.filter(l => {
    if (leadFilter === 'completed') return l.isCompleted !== false && l.status !== 'Incomplete';
    if (leadFilter === 'partial') return l.isCompleted === false || l.status === 'Incomplete';
    return true;
  });

  return (
    <div className="admin-dashboard">
      <div className="admin-header">
        <h1>Dashboard</h1>
        <div className="admin-actions">
          <button onClick={() => setIsAuthenticated(false)} className="cta-button secondary-cta">Logout</button>
        </div>
      </div>

      <div className="admin-tabs" style={{ display: 'flex', gap: '20px', marginBottom: '30px', flexWrap: 'wrap' }}>
        <button
          className={`cta-button ${activeTab === 'leads' ? 'primary-cta' : 'secondary-cta'}`}
          onClick={() => setActiveTab('leads')}
        >
          Project Leads ({leads.length})
        </button>
        <button
          className={`cta-button ${activeTab === 'works' ? 'primary-cta' : 'secondary-cta'}`}
          onClick={() => setActiveTab('works')}
        >
          Manage Portfolio ({works.length})
        </button>
        <button
          className={`cta-button ${activeTab === 'homepage' ? 'primary-cta' : 'secondary-cta'}`}
          onClick={() => setActiveTab('homepage')}
        >
          Homepage Content
        </button>
      </div>

      {activeTab === 'leads' && (
        <div className="table-container glass">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px', marginBottom: '20px' }}>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setLeadFilter('all')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '10px',
                  border: leadFilter === 'all' ? '1.5px solid #0f172a' : '1px solid var(--border-color)',
                  background: leadFilter === 'all' ? '#0f172a' : 'rgba(255, 255, 255, 0.8)',
                  color: leadFilter === 'all' ? '#ffffff' : '#475569',
                  fontWeight: '600',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                All Leads ({leads.length})
              </button>
              <button
                type="button"
                onClick={() => setLeadFilter('completed')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '10px',
                  border: leadFilter === 'completed' ? '1.5px solid #059669' : '1px solid var(--border-color)',
                  background: leadFilter === 'completed' ? '#059669' : 'rgba(255, 255, 255, 0.8)',
                  color: leadFilter === 'completed' ? '#ffffff' : '#059669',
                  fontWeight: '600',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                ✓ Submitted ({completedLeadsCount})
              </button>
              <button
                type="button"
                onClick={() => setLeadFilter('partial')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '10px',
                  border: leadFilter === 'partial' ? '1.5px solid #d97706' : '1px solid var(--border-color)',
                  background: leadFilter === 'partial' ? '#d97706' : 'rgba(255, 255, 255, 0.8)',
                  color: leadFilter === 'partial' ? '#ffffff' : '#d97706',
                  fontWeight: '600',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                ⚠️ Incomplete / Left Midway ({partialLeadsCount})
              </button>
            </div>

            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              ⚡ Auto-saves incomplete forms every 5s so you never lose a client lead!
            </span>
          </div>

          {loadingLeads ? (
            <div className="loading-state">Loading leads...</div>
          ) : filteredLeads.length === 0 ? (
            <div className="empty-state">No leads found in this view.</div>
          ) : (
            <table className="excel-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>WhatsApp</th>
                  <th>Website</th>
                  <th>Budget</th>
                  <th>Start Date</th>
                  <th>Turnaround</th>
                  <th>Description</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredLeads.map((lead) => {
                  const isPartial = lead.isCompleted === false || lead.status === 'Incomplete';
                  return (
                    <tr 
                      key={lead.id} 
                      onClick={() => setSelectedLead(lead)}
                      style={{ 
                        background: isPartial ? 'rgba(245, 158, 11, 0.04)' : undefined,
                        cursor: 'pointer'
                      }}
                      title="Click anywhere to inspect full details"
                    >
                      <td>
                        {isPartial ? (
                          <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#b45309', border: '1px solid rgba(245, 158, 11, 0.3)', fontWeight: '600', fontSize: '0.78rem' }}>
                            ⚠️ Incomplete
                          </span>
                        ) : (
                          <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.3)', fontWeight: '600', fontSize: '0.78rem' }}>
                            ✓ Submitted
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        {lead.createdAt?.toDate ? lead.createdAt.toDate().toLocaleDateString() : 'Just now'}
                      </td>
                      <td className="font-medium">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setSelectedLead(lead); }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#2563eb',
                            fontWeight: '700',
                            textAlign: 'left',
                            cursor: 'pointer',
                            padding: 0,
                            fontSize: '0.95rem',
                            textDecoration: 'underline'
                          }}
                        >
                          {lead.name || <em style={{ color: '#94a3b8' }}>Anonymous Client</em>}
                        </button>
                      </td>
                      <td>
                        {lead.email ? (
                          <a href={`mailto:${lead.email}`} onClick={(e) => e.stopPropagation()}>{lead.email}</a>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td>
                        {lead.whatsapp ? (
                          <a href={`https://wa.me/${lead.whatsapp?.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{lead.whatsapp}</a>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td>
                        {lead.website ? (
                          <a href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{lead.website}</a>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td>
                        {lead.budget ? (
                          <span className="badge">{lead.budget}</span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td>{lead.startDate || <span style={{ color: '#94a3b8' }}>—</span>}</td>
                      <td>{lead.turnaroundTime || <span style={{ color: '#94a3b8' }}>—</span>}</td>
                      <td className="desc-cell">
                        <div className="scrollable-desc">
                          {lead.description || <em style={{ color: '#94a3b8' }}>No description</em>}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button 
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setSelectedLead(lead); }} 
                            style={{
                              background: '#eff6ff',
                              color: '#2563eb',
                              border: '1px solid #bfdbfe',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '0.85rem',
                              fontWeight: '600',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            🔍 View
                          </button>
                          <button 
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleDeleteLead(lead.id); }} 
                            className="delete-btn"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Full Details Modal for Selected Lead */}
      {selectedLead && (
        <div 
          className="lead-modal-overlay"
          onClick={() => setSelectedLead(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            overflowY: 'auto'
          }}
        >
          <div 
            className="lead-modal-card glass"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '24px',
              maxWidth: '760px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              border: '1px solid rgba(226, 232, 240, 0.8)',
              padding: 'clamp(24px, 5vw, 40px)',
              position: 'relative'
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #f1f5f9', paddingBottom: '20px', marginBottom: '24px', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
                  <h2 style={{ margin: 0, fontSize: '1.6rem', fontWeight: '800', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    {selectedLead.name || 'Anonymous Client'}
                  </h2>
                  {selectedLead.isCompleted === false || selectedLead.status === 'Incomplete' ? (
                    <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#b45309', border: '1px solid rgba(245, 158, 11, 0.3)', fontWeight: '600', padding: '4px 12px' }}>
                      ⚠️ Incomplete Lead Draft
                    </span>
                  ) : (
                    <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.3)', fontWeight: '600', padding: '4px 12px' }}>
                      ✓ Submitted Project Lead
                    </span>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748b' }}>
                  Submitted on {selectedLead.createdAt?.toDate ? selectedLead.createdAt.toDate().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' }) : 'Recently'}
                </p>
              </div>

              <button 
                type="button"
                onClick={() => setSelectedLead(null)}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '36px',
                  height: '36px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: '1.2rem',
                  color: '#64748b',
                  transition: 'background 0.2s ease',
                  flexShrink: 0
                }}
                title="Close details"
              >
                ✕
              </button>
            </div>

            {/* Grid of Contact Info */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginBottom: '24px' }}>
              
              {/* Email Box */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
                  Email Address
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  {selectedLead.email ? (
                    <a href={`mailto:${selectedLead.email}`} style={{ color: '#2563eb', fontWeight: '600', textDecoration: 'none', wordBreak: 'break-all', fontSize: '0.95rem' }}>
                      {selectedLead.email}
                    </a>
                  ) : (
                    <span style={{ color: '#94a3b8' }}>Not provided</span>
                  )}
                  {selectedLead.email && (
                    <button 
                      type="button"
                      onClick={() => handleCopy(selectedLead.email, 'email')}
                      style={{ background: '#e2e8f0', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer', flexShrink: 0, fontWeight: '600' }}
                    >
                      {copiedField === 'email' ? '✓ Copied' : 'Copy'}
                    </button>
                  )}
                </div>
              </div>

              {/* WhatsApp Box */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
                  WhatsApp / Phone
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  {selectedLead.whatsapp ? (
                    <a 
                      href={`https://wa.me/${selectedLead.whatsapp?.replace(/[^0-9]/g, '')}`} 
                      target="_blank" 
                      rel="noreferrer"
                      style={{ color: '#16a34a', fontWeight: '600', textDecoration: 'none', fontSize: '0.95rem' }}
                    >
                      💬 {selectedLead.whatsapp}
                    </a>
                  ) : (
                    <span style={{ color: '#94a3b8' }}>Not provided</span>
                  )}
                  {selectedLead.whatsapp && (
                    <button 
                      type="button"
                      onClick={() => handleCopy(selectedLead.whatsapp, 'whatsapp')}
                      style={{ background: '#e2e8f0', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer', flexShrink: 0, fontWeight: '600' }}
                    >
                      {copiedField === 'whatsapp' ? '✓ Copied' : 'Copy'}
                    </button>
                  )}
                </div>
              </div>

              {/* Website Box */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', fontWeight: '700', display: 'block', marginBottom: '6px' }}>
                  Website / URL
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  {selectedLead.website ? (
                    <a 
                      href={selectedLead.website.startsWith('http') ? selectedLead.website : `https://${selectedLead.website}`} 
                      target="_blank" 
                      rel="noreferrer"
                      style={{ color: '#2563eb', fontWeight: '600', textDecoration: 'none', wordBreak: 'break-all', fontSize: '0.95rem' }}
                    >
                      🔗 {selectedLead.website}
                    </a>
                  ) : (
                    <span style={{ color: '#94a3b8' }}>Not provided</span>
                  )}
                  {selectedLead.website && (
                    <button 
                      type="button"
                      onClick={() => handleCopy(selectedLead.website, 'website')}
                      style={{ background: '#e2e8f0', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer', flexShrink: 0, fontWeight: '600' }}
                    >
                      {copiedField === 'website' ? '✓ Copied' : 'Copy'}
                    </button>
                  )}
                </div>
              </div>

            </div>

            {/* Project Scope Badges */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '24px' }}>
              <div style={{ background: '#eff6ff', padding: '14px 18px', borderRadius: '14px', border: '1px solid #bfdbfe' }}>
                <span style={{ fontSize: '0.78rem', color: '#1e40af', fontWeight: '600', display: 'block', marginBottom: '4px' }}>Estimated Budget</span>
                <strong style={{ fontSize: '1.05rem', color: '#1e3a8a' }}>{selectedLead.budget || 'Flexible / Not set'}</strong>
              </div>
              <div style={{ background: '#f0fdf4', padding: '14px 18px', borderRadius: '14px', border: '1px solid #bbf7d0' }}>
                <span style={{ fontSize: '0.78rem', color: '#166534', fontWeight: '600', display: 'block', marginBottom: '4px' }}>Target Start Date</span>
                <strong style={{ fontSize: '1.05rem', color: '#14532d' }}>{selectedLead.startDate || 'As soon as possible'}</strong>
              </div>
              <div style={{ background: '#faf5ff', padding: '14px 18px', borderRadius: '14px', border: '1px solid #e9d5ff' }}>
                <span style={{ fontSize: '0.78rem', color: '#6b21a8', fontWeight: '600', display: 'block', marginBottom: '4px' }}>Turnaround</span>
                <strong style={{ fontSize: '1.05rem', color: '#581c87' }}>{selectedLead.turnaroundTime || 'Standard'}</strong>
              </div>
            </div>

            {/* Complete Full Project Description */}
            <div style={{ marginBottom: '30px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '700', color: '#0f172a' }}>
                  Full Project Description & Brief:
                </h3>
                {selectedLead.description && (
                  <button 
                    type="button"
                    onClick={() => handleCopy(selectedLead.description, 'description')}
                    style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '6px 14px', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '600', cursor: 'pointer' }}
                  >
                    {copiedField === 'description' ? '✓ Description Copied' : '📋 Copy Text'}
                  </button>
                )}
              </div>
              <div 
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '16px',
                  padding: '22px',
                  fontSize: '1.02rem',
                  lineHeight: '1.8',
                  color: '#1e293b',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  minHeight: '130px',
                  userSelect: 'text'
                }}
              >
                {selectedLead.description || <em style={{ color: '#94a3b8' }}>No description was entered by the client.</em>}
              </div>
            </div>

            {/* Modal Actions Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderTop: '1px solid #f1f5f9', paddingTop: '20px' }}>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {selectedLead.whatsapp && (
                  <a 
                    href={`https://wa.me/${selectedLead.whatsapp?.replace(/[^0-9]/g, '')}`} 
                    target="_blank" 
                    rel="noreferrer"
                    className="cta-button primary-cta"
                    style={{ background: '#16a34a', borderColor: '#15803d', textDecoration: 'none', padding: '10px 22px', fontSize: '0.9rem' }}
                  >
                    Open WhatsApp Chat
                  </a>
                )}
                {selectedLead.email && (
                  <a 
                    href={`mailto:${selectedLead.email}?subject=EXTProduction%20Project%20Inquiry`}
                    className="cta-button secondary-cta"
                    style={{ textDecoration: 'none', padding: '10px 22px', fontSize: '0.9rem' }}
                  >
                    Send Email
                  </a>
                )}
              </div>

              <button 
                type="button"
                onClick={async () => {
                  if (window.confirm("Are you sure you want to delete this lead?")) {
                    await deleteDoc(doc(db, 'leads', selectedLead.id));
                    setSelectedLead(null);
                  }
                }}
                className="delete-btn"
                style={{ padding: '10px 20px', fontSize: '0.88rem' }}
              >
                🗑️ Delete Lead
              </button>
            </div>

          </div>
        </div>
      )}

      {activeTab === 'works' && (
        <div className="works-management-container" style={{ display: 'flex', gap: '40px', flexWrap: 'wrap' }}>

          <div className="add-work-form glass" style={{ padding: '30px', borderRadius: '24px', flex: '1', minWidth: '300px', height: 'fit-content' }}>
            <h2>Add New Video</h2>
            <form onSubmit={handleAddWork} style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Video Title</label>
                <input
                  type="text"
                  value={newWork.title}
                  onChange={(e) => setNewWork({ ...newWork, title: e.target.value })}
                  placeholder="e.g. Acme Corp Explainer"
                  className="admin-input"
                  style={{ margin: 0 }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Category</label>
                <select
                  value={newWork.category}
                  onChange={(e) => setNewWork({ ...newWork, category: e.target.value })}
                  className="admin-input"
                  style={{ margin: 0 }}
                >
                  <option value="explainers">Product Explainer</option>
                  <option value="keynotes">Product Keynote</option>
                  <option value="vertical">Vertical Video</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Video URL (MP4 or YouTube)</label>
                <input
                  type="text"
                  value={newWork.url}
                  onChange={(e) => setNewWork({ ...newWork, url: e.target.value })}
                  placeholder="https://..."
                  className="admin-input"
                  style={{ margin: 0 }}
                  required
                />
              </div>

              <button type="submit" className="cta-button primary-cta" disabled={isSubmittingWork} style={{ marginTop: '10px' }}>
                {isSubmittingWork ? 'Adding...' : 'Add to Portfolio'}
              </button>
            </form>
          </div>

          <div className="works-list" style={{ flex: '2', minWidth: '400px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px', marginBottom: '15px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: '700' }}>Portfolio Video Order & Arrangement</h2>
                <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  Arrange which video appears in <strong>#1 Front</strong>, 2nd, 3rd, etc. on your homepage tabs.
                </p>
              </div>
              {isUpdatingOrder && (
                <span style={{ fontSize: '0.85rem', color: '#2563eb', fontWeight: '600' }}>
                  ⏳ Updating order...
                </span>
              )}
            </div>

            {/* Category Filter Pills */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <button
                type="button"
                className={`cta-button ${worksCategoryFilter === 'all' ? 'primary-cta' : 'secondary-cta'}`}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
                onClick={() => setWorksCategoryFilter('all')}
              >
                All Videos ({works.length})
              </button>
              <button
                type="button"
                className={`cta-button ${worksCategoryFilter === 'explainers' ? 'primary-cta' : 'secondary-cta'}`}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
                onClick={() => setWorksCategoryFilter('explainers')}
              >
                Explainers ({works.filter(w => w.category === 'explainers').length})
              </button>
              <button
                type="button"
                className={`cta-button ${worksCategoryFilter === 'keynotes' ? 'primary-cta' : 'secondary-cta'}`}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
                onClick={() => setWorksCategoryFilter('keynotes')}
              >
                Keynotes ({works.filter(w => w.category === 'keynotes').length})
              </button>
              <button
                type="button"
                className={`cta-button ${worksCategoryFilter === 'vertical' ? 'primary-cta' : 'secondary-cta'}`}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
                onClick={() => setWorksCategoryFilter('vertical')}
              >
                Vertical 3D ({works.filter(w => w.category === 'vertical').length})
              </button>
            </div>

            <div className="table-container glass">
              {loadingWorks ? (
                <div className="loading-state">Loading portfolio...</div>
              ) : (
                (() => {
                  const filteredList = worksCategoryFilter === 'all' 
                    ? works 
                    : works.filter(w => w.category === worksCategoryFilter);
                  const sortedList = getSortedWorks(filteredList);

                  if (sortedList.length === 0) {
                    return <div className="empty-state">No portfolio videos in this category.</div>;
                  }

                  return (
                    <table className="excel-table">
                      <thead>
                        <tr>
                          <th style={{ width: '100px', textAlign: 'center' }}>Position</th>
                          <th style={{ width: '90px' }}>Preview</th>
                          <th>Title & Category</th>
                          <th style={{ width: '220px', textAlign: 'center' }}>Arrange Position</th>
                          <th style={{ width: '80px', textAlign: 'center' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedList.map((work, idx) => {
                          const posterUrl = getVideoPosterUrl(work.url, { isVertical: work.category === 'vertical' });
                          const isFirst = idx === 0;
                          const isLast = idx === sortedList.length - 1;

                          return (
                            <tr key={work.id} style={{ background: isFirst ? 'rgba(37, 99, 235, 0.04)' : 'transparent' }}>
                              <td style={{ textAlign: 'center' }}>
                                {isFirst ? (
                                  <span style={{ 
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '4px 10px', 
                                    borderRadius: '9999px', 
                                    background: 'rgba(16, 185, 129, 0.15)', 
                                    color: '#059669', 
                                    border: '1px solid rgba(16, 185, 129, 0.3)',
                                    fontWeight: '700',
                                    fontSize: '0.82rem'
                                  }}>
                                    ★ #1 Front
                                  </span>
                                ) : (
                                  <span style={{ fontWeight: '600', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                                    #{idx + 1}
                                  </span>
                                )}
                              </td>
                              <td>
                                <div style={{ 
                                  width: '70px', 
                                  height: '42px', 
                                  borderRadius: '8px', 
                                  overflow: 'hidden', 
                                  background: '#0f172a',
                                  position: 'relative'
                                }}>
                                  {posterUrl ? (
                                    <img 
                                      src={posterUrl} 
                                      alt={work.title} 
                                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                                    />
                                  ) : (
                                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '0.7rem' }}>
                                      🎬 Video
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div style={{ fontWeight: '600', color: '#0f172a', marginBottom: '4px' }}>
                                  {work.title}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span className="badge" style={{ textTransform: 'capitalize' }}>
                                    {work.category === 'explainers' ? 'Product Explainer' : work.category === 'keynotes' ? 'Product Keynote' : 'Vertical 3D'}
                                  </span>
                                  <a 
                                    href={work.url} 
                                    target="_blank" 
                                    rel="noreferrer" 
                                    style={{ fontSize: '0.78rem', color: '#2563eb', textDecoration: 'none' }}
                                  >
                                    View link ↗
                                  </a>
                                </div>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveWork(idx, -1, sortedList)}
                                    disabled={isFirst || isUpdatingOrder}
                                    title="Move position Up"
                                    style={{
                                      padding: '5px 9px',
                                      borderRadius: '8px',
                                      border: '1px solid #cbd5e1',
                                      background: isFirst ? '#f1f5f9' : '#ffffff',
                                      cursor: isFirst ? 'not-allowed' : 'pointer',
                                      fontSize: '0.82rem',
                                      fontWeight: '600',
                                      color: isFirst ? '#94a3b8' : '#0f172a',
                                      transition: 'all 0.2s ease'
                                    }}
                                  >
                                    ⬆️ Up
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleMoveWork(idx, 1, sortedList)}
                                    disabled={isLast || isUpdatingOrder}
                                    title="Move position Down"
                                    style={{
                                      padding: '5px 9px',
                                      borderRadius: '8px',
                                      border: '1px solid #cbd5e1',
                                      background: isLast ? '#f1f5f9' : '#ffffff',
                                      cursor: isLast ? 'not-allowed' : 'pointer',
                                      fontSize: '0.82rem',
                                      fontWeight: '600',
                                      color: isLast ? '#94a3b8' : '#0f172a',
                                      transition: 'all 0.2s ease'
                                    }}
                                  >
                                    ⬇️ Down
                                  </button>

                                  {!isFirst && (
                                    <button
                                      type="button"
                                      onClick={() => handleMakeFront(work.id, sortedList)}
                                      disabled={isUpdatingOrder}
                                      title="Set as #1 Front Video"
                                      style={{
                                        padding: '5px 9px',
                                        borderRadius: '8px',
                                        border: '1px solid rgba(16, 185, 129, 0.3)',
                                        background: 'rgba(16, 185, 129, 0.08)',
                                        color: '#059669',
                                        cursor: 'pointer',
                                        fontSize: '0.8rem',
                                        fontWeight: '600',
                                        transition: 'all 0.2s ease'
                                      }}
                                    >
                                      ★ Make Front
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <button 
                                  onClick={() => handleDeleteWork(work.id)} 
                                  className="delete-btn"
                                  style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  );
                })()
              )}
            </div>
          </div>

          {/* Live Slot Notification Badge Section */}
          <div className="slot-management-card glass" style={{ width: '100%', marginTop: '24px', padding: '32px', borderRadius: '24px', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px', marginBottom: '20px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: '700', color: '#0f172a', margin: 0 }}>🚨 Bottom Left Slot Notification Badge</h2>
                  <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.25)', fontWeight: '600' }}>Live on Website</span>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '6px', margin: 0 }}>
                  Customize the slot availability text displayed on the bottom-left floating badge in real-time.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveSlotNotification} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', fontSize: '0.92rem', color: '#0f172a' }}>
                  Badge Text (Full customizable text)
                </label>
                <input
                  type="text"
                  value={slotTextInput}
                  onChange={(e) => setSlotTextInput(e.target.value)}
                  placeholder="e.g. 2 slots left for current month"
                  className="admin-input"
                  style={{ margin: 0, width: '100%', maxWidth: '600px' }}
                  required
                />

                {/* Quick Presets */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: '600', color: 'var(--text-secondary)' }}>Quick Presets:</span>
                  {['1 slot left for current month', '2 slots left for current month', '3 slots left for current month', '5 slots left for this month', 'Only 2 slots left for this week', 'Fully booked for this month'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handlePresetSlot(preset)}
                      style={{
                        background: slotTextInput === preset ? 'rgba(239, 68, 68, 0.15)' : 'rgba(15, 23, 42, 0.05)',
                        color: slotTextInput === preset ? '#ef4444' : '#475569',
                        border: slotTextInput === preset ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(15, 23, 42, 0.1)',
                        padding: '5px 12px',
                        borderRadius: '12px',
                        fontSize: '0.8rem',
                        fontWeight: '500',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Badge Preview */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap', marginTop: '5px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: '600', color: 'var(--text-secondary)' }}>Live Visual Preview:</span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '10px 20px', borderRadius: '9999px', background: 'rgba(255, 255, 255, 0.95)', border: '1px solid rgba(239, 68, 68, 0.32)', boxShadow: '0 8px 24px rgba(239, 68, 68, 0.12)', width: 'fit-content' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.25)' }}></span>
                    <span style={{ fontSize: '0.88rem', fontWeight: '500', color: '#0f172a' }}>{slotTextInput || '2 slots left for current month'}</span>
                    <span style={{ color: '#ef4444', fontSize: '0.9rem' }}>→</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '18px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', fontWeight: '500', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={slotEnabled}
                      onChange={(e) => setSlotEnabled(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#ef4444' }}
                    />
                    Show Badge on Website
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', marginTop: '5px' }}>
                <button
                  type="submit"
                  className="cta-button primary-cta"
                  disabled={isSavingSlot}
                  style={{ padding: '12px 28px', fontSize: '0.95rem', background: '#ef4444', borderColor: '#dc2626' }}
                >
                  {isSavingSlot ? 'Saving...' : '✓ Update Slot Badge'}
                </button>
                {slotSaveSuccess && (
                  <span style={{ color: '#059669', fontWeight: '600', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    ✓ Updated! Live on website now.
                  </span>
                )}
              </div>
            </form>
          </div>

        </div>
      )}

      {activeTab === 'homepage' && (
        <div className="glass" style={{ padding: '32px', borderRadius: '24px', border: '1px solid rgba(37, 99, 235, 0.2)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px', marginBottom: '24px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: '700', color: '#0f172a', margin: 0 }}>Homepage Hero Title &amp; Tagline</h2>
                <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.3)', fontWeight: '600' }}>Live on Website</span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '6px', marginBottom: 0 }}>
                Edit the main homepage headline (including rotating accent words) and the tagline below it in real-time.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveHeroContent} style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '820px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', fontSize: '0.92rem', color: '#0f172a' }}>
                  Main Title — Line 1
                </label>
                <input
                  type="text"
                  value={heroTitleLine1}
                  onChange={(e) => setHeroTitleLine1(e.target.value)}
                  placeholder="e.g. Launch Partners For"
                  className="admin-input"
                  style={{ margin: 0, width: '100%' }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', fontSize: '0.92rem', color: '#0f172a' }}>
                  Main Title — Line 2 Prefix
                </label>
                <input
                  type="text"
                  value={heroTitleLine2Prefix}
                  onChange={(e) => setHeroTitleLine2Prefix(e.target.value)}
                  placeholder="e.g. Industry Leaders in"
                  className="admin-input"
                  style={{ margin: 0, width: '100%' }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', fontSize: '0.92rem', color: '#0f172a' }}>
                Main Title — Rotating Words (comma-separated)
              </label>
              <input
                type="text"
                value={heroRotatingWords}
                onChange={(e) => setHeroRotatingWords(e.target.value)}
                placeholder="e.g. SaaS., AI., Fintech."
                className="admin-input"
                style={{ margin: 0, width: '100%' }}
              />
              <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Words cycle every 5 seconds at the end of Line 2. Enter a single word for static text, or leave blank for none.
              </p>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', fontSize: '0.92rem', color: '#0f172a' }}>
                Homepage Tagline / Description
              </label>
              <textarea
                value={heroDescription}
                onChange={(e) => setHeroDescription(e.target.value)}
                placeholder="e.g. High-converting motion design, product demos, and brand films crafted for high-growth tech companies."
                className="admin-input"
                rows={3}
                style={{ margin: 0, width: '100%', resize: 'vertical', minHeight: '88px', fontFamily: 'inherit' }}
                required
              />
            </div>

            {/* Live Preview */}
            <div style={{ padding: '20px 24px', borderRadius: '16px', background: 'rgba(15, 23, 42, 0.04)', border: '1px solid rgba(15, 23, 42, 0.08)' }}>
              <span style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                Live Preview
              </span>
              <div style={{ fontSize: '1.35rem', fontWeight: '700', color: '#0f172a', lineHeight: 1.25, marginBottom: '8px' }}>
                <div>{heroTitleLine1 || 'Launch Partners For'}</div>
                <div>
                  {heroTitleLine2Prefix}{' '}
                  <span style={{ color: '#2563eb' }}>
                    {heroRotatingWords.split(',').map((w) => w.trim()).filter(Boolean)[0] || ''}
                  </span>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: '0.95rem', color: '#475569', lineHeight: 1.5 }}>
                {heroDescription || DEFAULT_HERO_DESCRIPTION}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="submit"
                className="cta-button primary-cta"
                disabled={isSavingHero}
                style={{ padding: '12px 28px', fontSize: '0.95rem' }}
              >
                {isSavingHero ? 'Saving...' : '✓ Update Homepage Content'}
              </button>
              <button
                type="button"
                onClick={handleResetHeroDefaults}
                className="cta-button secondary-cta"
                style={{ padding: '12px 20px', fontSize: '0.9rem' }}
              >
                Reset to Default
              </button>
              {heroSaveSuccess && (
                <span style={{ color: '#059669', fontWeight: '600', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  ✓ Updated! Live on website now.
                </span>
              )}
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
