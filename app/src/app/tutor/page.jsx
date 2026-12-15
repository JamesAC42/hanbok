'use client';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import MarkdownRenderer from '@/components/MarkdownRenderer';
import { useLanguage } from '@/contexts/LanguageContext';
import styles from '@/styles/pages/tutor.module.scss';
import Link from 'next/link';
import Tiger from '@/components/Tiger';
import { MaterialSymbolsDelete } from '@/components/icons/Delete';
import { MaterialSymbolsHistory } from '@/components/icons/History';
import { track } from '@/lib/analytics';
import { startCheckout, PRICE_IDS } from '@/lib/checkout';
import { isPlayStoreApp } from '@/lib/pwa';
import { sentenceHref } from '@/lib/sentenceLink';
import { tutorEvent } from '@/lib/tutorEvents';
import { forgetTutorSentence, holdTutorSentence, peekTutorSentence, releaseTutorSentence } from '@/lib/tutorSentence';
import ReplyFeedback from '@/components/tutor/ReplyFeedback';
import TutorRating from '@/components/tutor/TutorRating';
import TutorLanding from '@/components/tutor/public/TutorLanding';
import { claimTutorTry, hasTutorTry } from '@/lib/tutorTry';
import { TUTOR_APP_CLASS } from '@/lib/accountHint';

// One question per language for the signed-in empty state.
const exampleQuestions = {
  ko: "How do I use the particle 이/가?",
  ja: "What's the difference between は and が?",
  es: "When do I use ser vs estar?",
  fr: "How do subjunctive verbs work?"
};

export default function TutorPage() {
  const { user, isAuthenticated, loading } = useAuth();
  // The sales page (components/tutor/public) on the server and while auth is
  // still loading (user is null). Free accounts get it too, with their own free
  // question, unless they came to open a chat (appEntry, read after mount).
  // Paid plans get the chat app.
  const [appEntry, setAppEntry] = useState(null);
  const isFreeAccount = !!user && (user.tier || 0) === 0;
  const isPublic = !user || (isFreeAccount && appEntry === false);
  const [conversations, setConversations] = useState([]);
  const [currentConversation, setCurrentConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [targetLanguage, setTargetLanguage] = useState('ko');
  const [linkedSentence, setLinkedSentence] = useState(null);
  const [conversationCount, setConversationCount] = useState(null);
  const [conversationLimits, setConversationLimits] = useState(null);
  const [isLoadingLimits, setIsLoadingLimits] = useState(true);
  const messagesEndRef = useRef(null);
  
  // Use the existing language context
  const { t, supportedLanguages, getIcon } = useLanguage();

  // `?sentenceId=` still wins for a direct visit. Otherwise this is the id
  // stashed on the way in from a breakdown, cleared so the next bare /tutor
  // visit does not reopen it.
  const currentSentenceId = () => {
    if (typeof window === 'undefined') return null;
    return peekTutorSentence(window.location.search);
  };

  useEffect(() => {
    holdTutorSentence();
    if (typeof window !== 'undefined') peekTutorSentence(window.location.search);
    return () => releaseTutorSentence();
  }, []);

  // A chat, a sentence from a breakdown, a free question to claim, or the
  // "Your chats" link: open the app rather than the sales page.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAppEntry(!!(params.get('conversation') || params.get('view') === 'chats' || currentSentenceId() || hasTutorTry()));
  }, []);

  // The session is known, so whichever view is right is now on screen: undo
  // the first-paint hide from app/tutor/layout.jsx.
  useEffect(() => {
    if (!loading) document.documentElement.classList.remove(TUTOR_APP_CLASS);
  }, [loading]);

  // Scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Signed-in tab title. The public page keeps the layout title.
  useEffect(() => {
    if (!isAuthenticated) return;
    document.title = t('tutor.pageTitle');
  }, [isAuthenticated, t]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load conversations and limits on component mount
  useEffect(() => {
    loadConversations();
    loadConversationLimits();
  }, []);

  // The free question asked on the signed-out page becomes this account's
  // first chat, opened so the follow-up box is right there.
  useEffect(() => {
    if (!user?.userId || !hasTutorTry()) return;
    claimTutorTry().then((conversationId) => {
      // kept: it failed and stays saved in this browser for the next visit.
      track('tutor_try_claim', { ok: !!conversationId, kept: !conversationId && hasTutorTry() });
      if (!conversationId) return;
      const url = new URL(window.location);
      url.searchParams.set('conversation', String(conversationId));
      window.history.replaceState({}, '', url);
      // The URL effect below opens it once the list has loaded.
      loadConversations();
      loadConversationLimits();
    });
  }, [user?.userId]);

  useEffect(() => {
    if (loading || !isAuthenticated) return;
    const params = new URLSearchParams(window.location.search);
    tutorEvent('page_view', { from: currentSentenceId() ? 'sentence' : params.get('conversation') ? 'conversation' : 'direct' });
  }, [loading, isAuthenticated]);

  // The server says when to ask "How is Horang helping?" (askRating).
  const markAskRating = () => setCurrentConversation((c) => (c ? { ...c, askRating: true } : c));

  // Handle URL parameters for loading specific conversations and sentences
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const conversationId = urlParams.get('conversation');
    const sentenceId = currentSentenceId();
    
    if (conversationId && conversations.length > 0) {
      loadConversation(parseInt(conversationId));
    } else if (sentenceId) {
      loadSentencePreview(sentenceId);
      setSidebarCollapsed(true);
    }
  }, [conversations]);

  const loadSentencePreview = async (sentenceId) => {
    try {
      // Fetch sentence data
      const sentenceResponse = await fetch(`/api/sentences/${sentenceId}`, {
        credentials: 'include'
      });
      
      // The link may carry a publicId; conversations use the numeric id.
      let numericId = /^\d+$/.test(String(sentenceId)) ? sentenceId : null;
      if (sentenceResponse.ok) {
        const sentenceData = await sentenceResponse.json();
        setLinkedSentence(sentenceData.sentence);
        // Talk about the sentence in its own language, not the default.
        if (sentenceData.sentence?.originalLanguage) setTargetLanguage(sentenceData.sentence.originalLanguage);
        numericId = sentenceData.sentence?.sentenceId ?? numericId;
      }
      if (!numericId) return;

      // Fetch conversation count for this sentence
      const countResponse = await fetch(`/api/sentences/${numericId}/conversations/count`, {
        credentials: 'include'
      });
      
      if (countResponse.ok) {
        const countData = await countResponse.json();
        setConversationCount(countData);
      }
    } catch (error) {
      //console.error('Error loading sentence preview:', error);
    }
  };

  const loadConversations = async () => {
    try {
      setIsLoadingConversations(true);
      const response = await fetch('/api/conversations', {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        setConversations(data.conversations);
      } else {
        //console.error('Failed to load conversations');
      } 
    } catch (error) {
      //console.error('Error loading conversations:', error);
    } finally {
      setIsLoadingConversations(false);
    }
  };

  const loadConversationLimits = async () => {
    try {
      setIsLoadingLimits(true);
      const response = await fetch('/api/conversations/limits', {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        setConversationLimits(data.limits);
      } else {
        //console.error('Failed to load conversation limits');
      } 
    } catch (error) {
      //console.error('Error loading conversation limits:', error);
    } finally {
      setIsLoadingLimits(false);
    }
  };

  const loadConversation = async (conversationId) => {
    tutorEvent('conversation_open', {}, conversationId);
    try {
      setIsLoading(true);
      const response = await fetch(`/api/conversations/${conversationId}`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        setCurrentConversation(data.conversation);
        setMessages(data.conversation.messages);
        const convLanguage = data.conversation.sentence?.originalLanguage || data.conversation.targetLanguage;
        if (convLanguage) setTargetLanguage(convLanguage);
        setSidebarCollapsed(true);
      } else {
        //console.error('Failed to load conversation');
      }
    } catch (error) {
      //console.error('Error loading conversation:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const createNewConversation = async (initialMessage, sentenceId = null) => {
    try {
      setIsLoading(true);
      
      // Add user message to UI immediately
      const userMessage = {
        role: 'user',
        content: initialMessage,
        timestamp: new Date()
      };
      setMessages([userMessage]);
      setInputValue('');

      // Create conversation without AI response first
      const createResponse = await fetch('/api/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          initialMessage,
          sentenceId: sentenceId ? parseInt(sentenceId) : null,
          targetLanguage,
          responseLanguage: 'en',
          model: 'openai',
          skipAiResponse: true // Add flag to skip AI response in creation
        })
      });
      
      if (!createResponse.ok) {
        const error = await createResponse.json();
        throw new Error(error.message || 'Failed to create conversation');
      }
      track('tutor_start', { fromSentence: !!sentenceId });

      const conversationData = await createResponse.json();
      setCurrentConversation(conversationData.conversation);

      // Now stream the AI response
      const streamResponse = await fetch(`/api/conversations/${conversationData.conversation.conversationId}/messages/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          'Cache-Control': 'no-cache'
        },
        credentials: 'include',
        body: JSON.stringify({
          role: 'user',
          content: initialMessage,
          targetLanguage,
          responseLanguage: 'en',
          model: 'openai',
          isFirstMessage: true // Flag to handle first message specially
        })
      });

      if (!streamResponse.ok) {
        const errorData = await streamResponse.json();
        throw new Error(errorData.error || 'Failed to get AI response');
      }

      // Handle streaming response (same logic as sendMessage)
      const reader = streamResponse.body.getReader();
      const decoder = new TextDecoder();
      let aiMessageId = null;
      let currentAiMessage = null;
      let accumulatedContent = '';
      let sseBuffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          // An event can be split across reads; keep the unfinished line.
          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split('\n');
          sseBuffer = lines.pop();

          for (const line of lines) {
            if (line.trim() && line.startsWith('data: ')) {
              try {
                if (line.slice(6).trim() === '[DONE]') {
                  await loadConversations();
                  // Update conversation count if sentence is linked
                  if (sentenceId) {
                    loadSentencePreview(sentenceId);
                  }
                  return;
                }
                
                const data = JSON.parse(line.slice(6));
                
                if (data.error) {
                  throw new Error(data.error);
                }

                switch (data.type) {
                  case 'connected':
                    break;
                    
                  case 'userMessage':
                    // User message already added to UI
                    break;
                    
                  case 'aiStart':
                    aiMessageId = data.messageId;
                    currentAiMessage = {
                      role: 'assistant',
                      content: '',
                      timestamp: new Date(),
                      messageId: aiMessageId,
                      isStreaming: true
                    };
                    setMessages(prev => [...prev, currentAiMessage]);
                    break;
                    
                  case 'aiChunk':
                    if (data.messageId === aiMessageId) {
                      accumulatedContent += data.chunk || '';
                      setMessages(prev => prev.map(msg => 
                        msg.messageId === aiMessageId 
                          ? { ...msg, content: accumulatedContent }
                          : msg
                      ));
                    }
                    break;
                    
                  case 'aiComplete':
                    if (data.messageId === aiMessageId) {
                      setMessages(prev => prev.map(msg => 
                        msg.messageId === aiMessageId 
                          ? { 
                              ...msg, 
                              content: data.content,
                              timestamp: new Date(data.timestamp),
                              isStreaming: false
                            }
                          : msg
                      ));
                    }
                    if (data.askRating) markAskRating();
                    setIsLoading(false);
                    await loadConversations();
                    await loadConversationLimits(); // Refresh limits after creating conversation
                    // Update conversation count if sentence is linked
                    if (sentenceId) {
                      loadSentencePreview(sentenceId);
                    }
                    break;
                }
              } catch (parseError) {
                //console.error('Error parsing SSE data:', parseError);
              }
            }
          }
        }
      } catch (streamError) {
        //console.error('Error reading stream:', streamError);
        throw streamError;
      }
      
    } catch (error) {
      //console.error('Error creating conversation:', error);
      alert(error.message || t('tutor.errors.createFailed'));
      setMessages([]);
      setIsLoading(false);
    }
  };

  const sendMessage = async (content) => {
    // URL sentenceId wins; otherwise the id stashed on the way in from a breakdown.
    const rawSentenceId = currentSentenceId();
    const sentenceId = rawSentenceId ? (linkedSentence?.sentenceId ?? rawSentenceId) : null;
    
    // Check if user can create new conversations when sentence is linked
    if (!currentConversation && sentenceId && conversationCount && !conversationCount.canCreateMore) {
      tutorEvent('limit_hit', { reason: 'per_sentence' });
      alert(t('tutor.sentencePreview.limitReached')
        .replace('{count}', conversationCount.count)
        .replace('{maxAllowed}', conversationCount.maxAllowed));
      return;
    }

    // Check monthly conversation limits for new conversations
    if (!currentConversation && conversationLimits && !conversationLimits.canCreateConversation) {
      tutorEvent('limit_hit', { reason: 'monthly' });
      alert(t('tutor.limits.monthlyLimitReached'));
      return;
    }

    // Check if free users are trying to create blank conversations
    if (!currentConversation && !sentenceId && conversationLimits && !conversationLimits.canCreateBlankConversation) {
      tutorEvent('limit_hit', { reason: 'free_blank' });
      alert(t('tutor.limits.freeUserRestriction'));
      return;
    }
    
    if (!currentConversation) {
      // Create new conversation
      await createNewConversation(content, sentenceId);
      return;
    }

    // Check if current conversation has reached message limit
    if (currentConversation && conversationLimits) {
      const currentUserMessages = messages.filter(msg => msg.role === 'user').length;
      if (currentUserMessages >= conversationLimits.maxUserMessages) {
        tutorEvent('limit_hit', { reason: 'messages' }, currentConversation.conversationId);
        alert(t('tutor.limits.messageLimitReached')
          .replace('{limit}', conversationLimits.maxUserMessages));
        return;
      }
    }

    try {
      setIsLoading(true);
      
      // Add user message to UI immediately
      const userMessage = {
        role: 'user',
        content,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, userMessage]);
      setInputValue('');

      // Send to streaming API
      const response = await fetch(`/api/conversations/${currentConversation.conversationId}/messages/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          'Cache-Control': 'no-cache'
        },
        credentials: 'include',
        body: JSON.stringify({
          role: 'user',
          content,
          targetLanguage,
          responseLanguage: 'en',
          model: 'openai' // Use OpenAI for streaming
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to send message');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let aiMessageId = null;
      let currentAiMessage = null;
      let accumulatedContent = '';
      let sseBuffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          // An event can be split across reads; keep the unfinished line.
          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split('\n');
          sseBuffer = lines.pop();

          for (const line of lines) {
            if (line.trim() && line.startsWith('data: ')) {
              try {
                // Check for done signal
                if (line.slice(6).trim() === '[DONE]') {
                  return;
                }
                
                const data = JSON.parse(line.slice(6));
                
                if (data.error) {
                  throw new Error(data.error);
                }

                switch (data.type) {
                  case 'connected':
                    break;
                    
                  case 'userMessage':
                    // User message confirmed by server (already added to UI)
                    break;
                    
                  case 'aiStart':
                    // AI response started - create placeholder message
                    aiMessageId = data.messageId;
                    currentAiMessage = {
                      role: 'assistant',
                      content: '',
                      timestamp: new Date(),
                      messageId: aiMessageId,
                      isStreaming: true
                    };
                    setMessages(prev => [...prev, currentAiMessage]);
                    break;
                    
                  case 'aiChunk':
                    // Update the AI message with new content
                    if (data.messageId === aiMessageId) {
                      accumulatedContent += data.chunk || '';
                      setMessages(prev => prev.map(msg => 
                        msg.messageId === aiMessageId 
                          ? { ...msg, content: accumulatedContent }
                          : msg
                      ));
                    }
                    break;
                    
                  case 'aiComplete':
                    // AI response completed
                    if (data.messageId === aiMessageId) {
                      setMessages(prev => prev.map(msg => 
                        msg.messageId === aiMessageId 
                          ? { 
                              ...msg, 
                              content: data.content,
                              timestamp: new Date(data.timestamp),
                              isStreaming: false
                            }
                          : msg
                      ));
                    }
                    if (data.askRating) markAskRating();
                    setIsLoading(false);
                    await loadConversations(); // Refresh to update lastUpdated
                    await loadConversationLimits(); // Refresh limits after sending message
                    break;
                }
              } catch (parseError) {
                console.error('Error parsing SSE data:', parseError);
              }
            }
          }
        }
      } catch (streamError) {
        console.error('Error reading stream:', streamError);
        throw streamError;
      }

    } catch (error) {
      //console.error('Error sending message:', error);
      alert(error.message || t('tutor.errors.sendFailed'));
      // Remove the user message we optimistically added
      setMessages(prev => prev.slice(0, -1));
      setIsLoading(false);
    }
  };

  const deleteConversation = async (conversationId) => {
    if (!confirm(t('tutor.deleteConfirm'))) {
      return;
    }

    try {
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      
      if (response.ok) {
        tutorEvent('conversation_delete', {}, conversationId);
        await loadConversations();
        if (currentConversation?.conversationId === conversationId) {
          setCurrentConversation(null);
          setMessages([]);
        }
      } else {
        const error = await response.json();
        alert(error.message || t('tutor.deleteFailed'));
      }
    } catch (error) {
      //console.error('Error deleting conversation:', error);
              alert(t('tutor.deleteFailed'));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputValue.trim() && !isLoading) {
      sendMessage(inputValue.trim());
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Helper functions to determine input state
  const canCreateNewConversation = () => {
    if (!conversationLimits) return true;
    
    const sentenceId = currentSentenceId();
    
    // Check monthly limit
    if (!conversationLimits.canCreateConversation) return false;
    
    // Check if free user trying to create blank conversation
    if (!sentenceId && !conversationLimits.canCreateBlankConversation) return false;
    
    // Check sentence-specific limits if applicable
    if (sentenceId && conversationCount && !conversationCount.canCreateMore) return false;
    
    return true;
  };

  const canSendMessage = () => {
    if (!currentConversation) {
      // For new conversations, check if we can create one
      return canCreateNewConversation();
    }
    
    // For existing conversations, check message limit
    if (conversationLimits) {
      const currentUserMessages = messages.filter(msg => msg.role === 'user').length;
      return currentUserMessages < conversationLimits.maxUserMessages;
    }
    
    return true;
  };

  const getInputDisableReason = () => {
    if (!conversationLimits) return null;
    
    const sentenceId = currentSentenceId();
    
    if (!currentConversation) {
      // New conversation restrictions
      if (!conversationLimits.canCreateConversation) {
        return t('tutor.limits.monthlyLimitReached');
      }
      if (!sentenceId && !conversationLimits.canCreateBlankConversation) {
        return t('tutor.limits.freeUserRestriction');
      }
      if (sentenceId && conversationCount && !conversationCount.canCreateMore) {
        return t('tutor.sentencePreview.limitReached')
          .replace('{count}', conversationCount.count)
          .replace('{maxAllowed}', conversationCount.maxAllowed);
      }
    } else {
      // Existing conversation message limit
      const currentUserMessages = messages.filter(msg => msg.role === 'user').length;
      if (currentUserMessages >= conversationLimits.maxUserMessages) {
        return t('tutor.limits.messageLimitReached')
          .replace('{limit}', conversationLimits.maxUserMessages);
      }
    }
    
    return null;
  };

  // A free account on a bare /tutor visit can't start a blank chat: show how
  // to start one from a breakdown instead of a dead input box.
  const freeNeedsSentence = !currentConversation
    && !linkedSentence
    && !!conversationLimits
    && conversationLimits.canCreateBlankConversation === false
    && !currentSentenceId()
    && !(typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('conversation'));
  // With no chats yet the history panel is empty; on phones it would cover the card.
  useEffect(() => {
    if (freeNeedsSentence && !isLoadingConversations && conversations.length === 0) setSidebarCollapsed(true);
  }, [freeNeedsSentence, isLoadingConversations, conversations.length]);
  const freeTrialDays = (typeof window !== 'undefined' && isPlayStoreApp()) ? 0 : (user?.plusCardTrialDays || 0);
  const startPlusTrial = async () => {
    track('tutor_free_start', { pick: 'trial' });
    const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, { offer: 'tutorFree' });
    if (!ok) window.location.href = '/pricing';
  };

  // Signed out (and the server HTML), or a free account on a bare visit: the
  // page that sells Horang, with one free question (components/tutor/public).
  if (isPublic) {
    return (
      <ContentPage>
        <TutorLanding
          account={isFreeAccount ? {
            trialDays: freeTrialDays,
            chats: isLoadingConversations ? null : conversations.length,
          } : null}
        />
        <Footer />
      </ContentPage>
    );
  }

  return (
    <Dashboard noScroll>
      <div className={styles.tutorContainer}>
        {/* Sidebar */}
        <div className={`${styles.sidebar} ${sidebarCollapsed ? styles.collapsed : ''}`}>
          <div className={styles.sidebarHeader}>
            <h3>{t('tutor.chatHistory')}</h3>
            <button 
              className={styles.toggleButton}
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              title={t('tutor.collapseSidebar')}
              aria-label={t('tutor.collapseSidebar')}
            >
              ←
            </button>
          </div>
          
          <button 
            className={styles.newChatButton}
            onClick={() => {
              // Clear URL parameters when starting a blank conversation
              forgetTutorSentence();
              const url = new URL(window.location);
              url.searchParams.delete('sentenceId');
              url.searchParams.delete('conversation');
              window.history.replaceState({}, '', url);
              tutorEvent('new_chat');
              
              setCurrentConversation(null);
              setMessages([]);
              setLinkedSentence(null);
              setConversationCount(null);
              setSidebarCollapsed(true);
            }}
            disabled={!canCreateNewConversation()}
            title={
              !canCreateNewConversation() && conversationLimits && !conversationLimits.canCreateBlankConversation 
                ? t('tutor.limits.freeUserRestriction')
                : !canCreateNewConversation() && conversationLimits && !conversationLimits.canCreateConversation
                ? t('tutor.limits.monthlyLimitReached')
                : ''
            }
          >
            {t('tutor.newChat')}
          </button>

          {/* Rate Limit Status */}
          {conversationLimits && !isLoadingLimits && (
            <div className={styles.rateLimitStatus}>
              <div className={styles.rateLimitInfo}>
                <span className={styles.rateLimitLabel}>
                  {t('tutor.limits.monthlyConversations')}
                </span>
                <span className={styles.rateLimitUsage}>
                  {conversationLimits.monthlyConversations.used}/{conversationLimits.monthlyConversations.total}
                </span>
              </div>
              {conversationLimits.monthlyConversations.total > 0 && (
                <div className={styles.rateLimitBar}>
                  <i style={{ width: `${Math.min(100, (conversationLimits.monthlyConversations.used / conversationLimits.monthlyConversations.total) * 100)}%` }} />
                </div>
              )}
              
              {conversationLimits.tier === 0 && (
                <div className={styles.tierNotice}>
                  {t('tutor.limits.freeUserNotice')}
                </div>
              )}
              
              {!conversationLimits.canCreateConversation && (
                <div className={styles.limitWarning}>
                  {t('tutor.limits.monthlyLimitReachedWarning')}
                </div>
              )}
            </div>
          )}
          
          <div className={styles.conversationsList}>
            {isLoadingConversations ? (
              <div className={styles.loadingConversations}>
                {t('tutor.loadingConversations')}
              </div>
            ) : conversations.length > 0 ? (
              conversations.map(conversation => (
                <div
                  key={conversation.conversationId}
                  className={`${styles.conversationItem} ${
                    currentConversation?.conversationId === conversation.conversationId ? styles.active : ''
                  }`}
                  onClick={() => loadConversation(conversation.conversationId)}
                >
                  <div className={styles.conversationTitle}>
                    {conversation.title}
                  </div>
                  <div className={styles.conversationMeta}>
                    <span>{formatDate(conversation.lastUpdated)}</span>
                    <button
                      className={styles.deleteButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteConversation(conversation.conversationId);
                      }}
                      title={t('tutor.deleteConversation')}
                      aria-label={t('tutor.deleteConversation')}
                    >
                      <MaterialSymbolsDelete />
                    </button>
                  </div>
                  {conversation.sentence && (
                    <div className={styles.conversationSentence}>
                      <span className={styles.linkedLabel}>{t('tutor.linkedTo')}</span> {conversation.sentence.text.substring(0, 50)}…
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className={styles.noConversations}>
                {t('tutor.noConversations')}
              </div>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className={styles.mainContent}>
          {(sidebarCollapsed || currentConversation) && (
            <div className={styles.mainTop}>
              {sidebarCollapsed && (
                <button 
                  className={styles.collapsedToggle}
                  onClick={() => setSidebarCollapsed(false)}
                  title={t('tutor.showSidebar')}
                >
                  <MaterialSymbolsHistory />
                  <span>{t('tutor.chatHistory')}</span>
                </button>
              )}
              {currentConversation && (
                <h1 className={styles.chatTitle}>{currentConversation.title}</h1>
              )}
            </div>
          )}
          
          {/* Sentence Preview Banner */}
          {linkedSentence && !currentConversation && (
            <div className={styles.sentencePreview}>
              <div className={styles.sentencePreviewHeader}>
                <h3>{t('tutor.sentencePreview.title')}</h3>
                {conversationCount && (
                  <span className={styles.conversationStats}>
                    {conversationCount.count}/{conversationCount.maxAllowed === Infinity ? '∞' : conversationCount.maxAllowed} {t('tutor.sentencePreview.conversationsUsed')}
                  </span>
                )}
              </div>
              <div className={styles.sentenceText}>
                "{linkedSentence.text}"
              </div>
              {linkedSentence.analysis?.translation && (
                <div className={styles.sentenceTranslation}>
                  "{linkedSentence.analysis.translation}"
                </div>
              )}
              {conversationCount && !conversationCount.canCreateMore && (
                <div className={styles.limitWarning}>
                  {t('tutor.sentencePreview.limitWarning')}
                </div>
              )}
            </div>
          )}
          
          {currentConversation ? (
            <>
              {/* Sentence Context Banner for Active Conversations */}
              {currentConversation.sentence && (
                <div className={styles.activeSentenceContext}>
                  <div className={styles.activeSentenceHeader}>
                    <span className={styles.contextLabel}>{t('tutor.activeSentence.discussing')}</span>
                    <Link 
                      href={sentenceHref({ publicId: currentConversation.sentence?.publicId, sentenceId: currentConversation.sentenceId })}
                      className={styles.viewAnalysisLink}
                      onClick={() => tutorEvent('view_analysis', {}, currentConversation.conversationId)}
                    >
                      {t('tutor.activeSentence.viewAnalysis')}
                    </Link>
                  </div>
                  <div className={styles.activeSentenceText}>
                    "{currentConversation.sentence.text}"
                  </div>
                  {currentConversation.sentence.analysis?.translation && (
                    <div className={styles.activeSentenceTranslation}>
                      "{currentConversation.sentence.analysis.translation}"
                    </div>
                  )}
                </div>
              )}
              
              <div className={styles.chatMessages}>
                {messages.map((message, index) => (
                  <div key={index} className={`${styles.messageWrapper} ${styles[message.role]}`}>
                    {message.role === 'assistant' && (
                      <div className={styles.tutorBubble}>
                        <Tiger pose="happy" size={38} label={t('tutor.messages.aiTutor')} />
                      </div>
                    )}
                    <div className={`${styles.message} ${styles[message.role]} ${message.isStreaming ? styles.streaming : ''}`}>
                      {message.role === 'assistant' ? (
                        <MarkdownRenderer content={message.content} />
                      ) : (
                        <div>{message.content}</div>
                      )}
                      {message.isStreaming && (
                        <div className={styles.streamingIndicator}>
                          <span>{t('tutor.messages.writing')}</span>
                          <div className={styles.loadingDots}>
                            <span></span>
                            <span></span>
                            <span></span>
                          </div>
                        </div>
                      )}
                      <div className={styles.messageTimestamp}>
                        {formatDate(message.timestamp)}
                      </div>
                      {message.role === 'assistant' && !message.isStreaming && (
                        <ReplyFeedback
                          key={message.messageId}
                          conversationId={currentConversation.conversationId}
                          messageId={message.messageId}
                          initial={message.feedback}
                        />
                      )}
                    </div>
                  </div>
                ))}
                
                {isLoading && !messages.some(msg => msg.isStreaming) && (
                  <div className={`${styles.messageWrapper} ${styles.assistant}`}>
                    <div className={styles.tutorBubble}>
                      <Tiger pose="happy" size={38} label={t('tutor.messages.aiTutor')} />
                    </div>
                    
                    <div className={styles.loadingMessage}>
                      <span>{t('tutor.messages.aiThinking')}</span>
                      <div className={styles.loadingDots}>
                        <span></span>
                        <span></span>
                        <span></span>
                      </div>
                    </div>
                  </div>
                )}
                {currentConversation.askRating && !isLoading && (
                  <TutorRating
                    key={currentConversation.conversationId}
                    conversationId={currentConversation.conversationId}
                    onDone={() => setCurrentConversation((c) => (c ? { ...c, askRating: false } : c))}
                  />
                )}
                <div ref={messagesEndRef} />
              </div>
            </>
          ) : freeNeedsSentence ? (
            <div className={styles.emptyState}>
              <div className={styles.freeStart}>
                <Tiger pose="teach" size={120} label="" />
                <h1>Ask Horang about a sentence</h1>
                <p>
                  On the free plan, chats start from a breakdown. Break down a sentence, then tap
                  Ask Horangi under it. Your chats show up here.
                </p>
                <div className={styles.freeStartButtons}>
                  <Link href="/analyze" className={styles.freeStartMain} onClick={() => track('tutor_free_start', { pick: 'analyze' })}>
                    Break down a sentence
                  </Link>
                  {freeTrialDays > 0 ? (
                    <button type="button" className={styles.freeStartPlus} onClick={startPlusTrial}>
                      Try Plus free for {freeTrialDays} days
                    </button>
                  ) : (
                    <Link href="/pricing" className={styles.freeStartPlus} onClick={() => track('tutor_free_start', { pick: 'pricing' })}>
                      Ask about anything with Plus
                    </Link>
                  )}
                </div>
                {freeTrialDays > 0 && (
                  <p className={styles.freeStartFine}>Plus lets you start a blank chat about anything. Cancel before the {freeTrialDays} days are up and you pay nothing.</p>
                )}
              </div>
            </div>
          ) : (
            <div className={styles.emptyState}>
              <div className={styles.tutorIntro}>
                <div className={styles.tutorCharacter}>
                  <Tiger pose="wave" size={124} motion="bob" label={t('tutor.messages.aiTutor')} />
                </div>
                <div className={styles.tutorIntroText}>
                  <h1>{t('tutor.intro.title')}</h1>
                  <div className={styles.languageSwitcher}>
                    <label className={styles.languageLabel}>
                      {t('tutor.intro.chooseLanguage')}
                    </label>
                    <select 
                      value={targetLanguage}
                      onChange={(e) => { setTargetLanguage(e.target.value); tutorEvent('language_change', { on: e.target.value }); }}
                      className={styles.languageSelect}
                    >
                      {Object.entries(supportedLanguages).map(([code, name]) => (
                        <option key={code} value={code}>
                          {name.charAt(0).toUpperCase() + name.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p>
                    {t('tutor.intro.description')}
                  </p>
                  
                  {/* Language Switcher */}
                  

                  <div className={styles.exampleQuestions}>
                    <strong>{t('tutor.intro.tryAsking')}</strong>
                    <ul className={styles.exampleList}>
                      {Object.entries(exampleQuestions).map(([lang, question]) => (
                        <li key={lang} className={styles.exampleItem}>
                          <span className={styles.exampleIcon}>
                            {getIcon(lang)}
                          </span>
                          <span>{question}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
              {/* 
              Tier Limitations (for reference):
              - Free: 1 message per conversation, 1 conversation per sentence
              - Basic: 200 messages per conversation, 1 conversation per sentence  
              - Plus: 200 messages per conversation, unlimited conversations per sentence
              */}
            </div>
          )}
          
          {!freeNeedsSentence && <div className={styles.chatInput}>
            {/* Show disable reason if input is disabled */}
            {getInputDisableReason() && (
              <div className={styles.inputDisableMessage}>
                {getInputDisableReason()}
              </div>
            )}
            
            <form onSubmit={handleSubmit} className={styles.inputContainer}>
              <textarea
                className={styles.messageInput}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={
                  !canSendMessage() && getInputDisableReason()
                    ? t('tutor.messages.inputDisabled')
                    : currentConversation 
                    ? t('tutor.messages.typePlaceholder')
                    : t('tutor.messages.startPlaceholder')
                }
                disabled={isLoading || !canSendMessage()}
                rows={1}
              />
              <button 
                type="submit" 
                className={styles.sendButton}
                disabled={!inputValue.trim() || isLoading || !canSendMessage()}
              >
                {t('tutor.messages.send')}
              </button>
            </form>
          </div>}
        </div>
      </div>
    </Dashboard>
  );
}