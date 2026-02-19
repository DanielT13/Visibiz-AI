'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { Message, STATUS_LABELS, STATUS_COLORS } from '@/types/messages'
import { PLATFORM_ICONS, PLATFORM_COLORS, PLATFORM_LABELS } from '@/types/business'
import Skeleton, { SkeletonListItem } from '@/components/ui/Skeleton'
import EmptyState, { EmptyMessages } from '@/components/ui/EmptyState'

interface Contact {
  id: string
  name: string | null
  phone: string | null
  platform: string
}

interface Conversation {
  contact: Contact
  lastMessage: Message | null
  unreadCount: number
}

interface ReplySuggestion {
  text: string
  tone: 'professional' | 'friendly' | 'promotional'
}

export default function MessagesPage() {
  const { user } = useAuth()
  const [businessId, setBusinessId] = useState<string | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [newMessage, setNewMessage] = useState('')
  const [aiSuggesting, setAiSuggesting] = useState(false)
  const [aiSuggestions, setAiSuggestions] = useState<ReplySuggestion[]>([])
  const [aiSuggestionError, setAiSuggestionError] = useState<string | null>(null)
  const [aiSuggestionFallback, setAiSuggestionFallback] = useState(false)
  const [aiSuggestionRetryAfter, setAiSuggestionRetryAfter] = useState<number | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [platformFilter, setPlatformFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Fetch user's business
  const fetchBusiness = useCallback(async () => {
    if (!user) return null

    const supabase = createClient()
    const { data, error } = await supabase
      .from('businesses')
      .select('id')
      .eq('owner_id', user.id)
      .limit(1)
      .single()

    if (error) {
      console.error('Error fetching business:', error)
      return null
    }

    return data?.id || null
  }, [user])

  // Fetch conversations
  const fetchConversations = useCallback(async (bizId: string) => {
    const supabase = createClient()
    
    // Get all contacts with their last message
    const { data: contacts, error: contactsError } = await supabase
      .from('contacts')
      .select('id, name, phone, platform')
      .eq('business_id', bizId)
      .order('last_contact_at', { ascending: false })

    if (contactsError) {
      console.error('Error fetching contacts:', contactsError)
      return []
    }

    // For each contact, get their last message and unread count
    const conversationPromises = (contacts || []).map(async (contact: { id: string; name: string | null; phone: string | null; platform: string }) => {
      const { data: lastMessage } = await supabase
        .from('messages')
        .select('*')
        .eq('contact_id', contact.id)
        .order('sent_at', { ascending: false })
        .limit(1)
        .single()

      const { count: unreadCount } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('contact_id', contact.id)
        .eq('direction', 'inbound')
        .is('read_at', null)

      return {
        contact,
        lastMessage: lastMessage || null,
        unreadCount: unreadCount || 0,
      }
    })

    return Promise.all(conversationPromises)
  }, [])

  // Fetch messages for a contact
  const fetchMessages = useCallback(async (contactId: string) => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('contact_id', contactId)
      .order('sent_at', { ascending: true })

    if (error) {
      console.error('Error fetching messages:', error)
      return []
    }

    return data || []
  }, [])

  // Initial load
  useEffect(() => {
    async function loadData() {
      setLoading(true)
      const bizId = await fetchBusiness()
      setBusinessId(bizId)
      
      if (bizId) {
        const conversationsData = await fetchConversations(bizId)
        setConversations(conversationsData)
      }
      
      setLoading(false)
    }

    if (user) {
      loadData()
    }
  }, [user, fetchBusiness, fetchConversations])

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Select a conversation
  const handleSelectConversation = async (conversation: Conversation) => {
    setSelectedContact(conversation.contact)
    setLoadingMessages(true)
    setAiSuggestions([])
    setAiSuggestionError(null)
    setAiSuggestionFallback(false)
    setAiSuggestionRetryAfter(null)
    setSendError(null)
    
    const messagesData = await fetchMessages(conversation.contact.id)
    setMessages(messagesData)
    setLoadingMessages(false)

    // Mark messages as read
    if (conversation.unreadCount > 0 && businessId) {
      const supabase = createClient()
      await supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('contact_id', conversation.contact.id)
        .eq('direction', 'inbound')
        .is('read_at', null)
      
      // Update unread count in state
      setConversations(prev => 
        prev.map(c => 
          c.contact.id === conversation.contact.id 
            ? { ...c, unreadCount: 0 }
            : c
        )
      )
    }
  }

  // Generate AI reply suggestions from recent conversation context
  const handleGenerateReplySuggestions = async () => {
    if (!selectedContact) return

    const contextMessages = messages
      .slice(-20)
      .filter((msg): msg is Message & { content: string } => (
        typeof msg.content === 'string' &&
        msg.content.trim().length > 0
      ))
      .map(msg => ({
        role: msg.direction === 'inbound' ? 'client' as const : 'business' as const,
        content: msg.content.trim(),
      }))

    if (contextMessages.length === 0) {
      setAiSuggestionError('Pas assez de messages pour generer des suggestions.')
      setAiSuggestions([])
      setAiSuggestionFallback(false)
      setAiSuggestionRetryAfter(null)
      return
    }

    setAiSuggesting(true)
    setAiSuggestionError(null)
    setAiSuggestionFallback(false)
    setAiSuggestionRetryAfter(null)

    try {
      const response = await fetch('/api/ai/suggest-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: contextMessages,
        }),
      })

      const data = await response.json() as {
        suggestions?: ReplySuggestion[]
        fallbackUsed?: boolean
        retryAfterSeconds?: number
        error?: string
      }

      if (!response.ok || !Array.isArray(data.suggestions)) {
        setAiSuggestions([])
        setAiSuggestionError(data.error || 'Impossible de generer des suggestions IA.')
        setAiSuggestionFallback(false)
        setAiSuggestionRetryAfter(
          typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : null
        )
        return
      }

      setAiSuggestions(data.suggestions)
      setAiSuggestionFallback(!!data.fallbackUsed)
      setAiSuggestionRetryAfter(
        typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : null
      )
    } catch (error) {
      console.error('Error generating AI suggestions:', error)
      setAiSuggestions([])
      setAiSuggestionError('Erreur lors de la generation IA.')
      setAiSuggestionFallback(false)
      setAiSuggestionRetryAfter(null)
    } finally {
      setAiSuggesting(false)
    }
  }

  // Send a message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedContact || !businessId || !newMessage.trim()) return

    setSending(true)
    setSendError(null)
    const supabase = createClient()
    const messageContent = newMessage.trim()
    const isWhatsAppContact = selectedContact.platform === 'whatsapp'

    try {
      let sentMessage: Message | null = null

      if (isWhatsAppContact) {
        if (!selectedContact.phone) {
          throw new Error('Ce contact WhatsApp n a pas de numero de telephone.')
        }

        const sendResponse = await fetch('/api/whatsapp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: selectedContact.phone,
            type: 'text',
            content: messageContent,
            contactId: selectedContact.id,
            businessId,
          }),
        })

        const sendData = await sendResponse.json() as {
          success?: boolean
          messageId?: string
          stored?: boolean
          error?: string
        }

        if (!sendResponse.ok || !sendData.success) {
          throw new Error(sendData.error || 'Echec envoi WhatsApp')
        }

        if (sendData.stored) {
          const refreshedMessages = await fetchMessages(selectedContact.id)
          setMessages(refreshedMessages)
          sentMessage = refreshedMessages.length > 0
            ? refreshedMessages[refreshedMessages.length - 1]
            : null
        } else {
          const { data: localMessage, error: localInsertError } = await supabase
            .from('messages')
            .insert({
              business_id: businessId,
              contact_id: selectedContact.id,
              platform: selectedContact.platform,
              direction: 'outbound',
              message_type: 'text',
              content: messageContent,
              status: 'sent',
              external_message_id: sendData.messageId || null,
              sent_at: new Date().toISOString(),
            })
            .select()
            .single()

          if (localInsertError) throw localInsertError
          sentMessage = localMessage
          setMessages(prev => [...prev, localMessage])
        }
      } else {
        // Non-WhatsApp channels keep local persistence until API integrations are added.
        const { data: localMessage, error: localInsertError } = await supabase
          .from('messages')
          .insert({
            business_id: businessId,
            contact_id: selectedContact.id,
            platform: selectedContact.platform,
            direction: 'outbound',
            message_type: 'text',
            content: messageContent,
            status: 'sent',
            sent_at: new Date().toISOString(),
          })
          .select()
          .single()

        if (localInsertError) throw localInsertError
        sentMessage = localMessage
        setMessages(prev => [...prev, localMessage])
      }

      setNewMessage('')
      setAiSuggestions([])
      setAiSuggestionError(null)
      setAiSuggestionFallback(false)
      setAiSuggestionRetryAfter(null)
      setSendError(null)

      // Update conversation list
      if (sentMessage) {
        setConversations(prev => {
          const updated = prev.map(c => 
            c.contact.id === selectedContact.id 
              ? { ...c, lastMessage: sentMessage }
              : c
          )
          // Move this conversation to the top
          const sorted = updated.sort((a, b) => {
            const aTime = a.lastMessage?.sent_at || ''
            const bTime = b.lastMessage?.sent_at || ''
            return bTime.localeCompare(aTime)
          })
          return sorted
        })
      } else {
        const refreshedConversations = await fetchConversations(businessId)
        setConversations(refreshedConversations)
      }
    } catch (error) {
      console.error('Error sending message:', error)
      const message = error instanceof Error ? error.message : 'Erreur lors de l envoi'
      setSendError(message)
    } finally {
      setSending(false)
    }
  }

  // Filter conversations
  const filteredConversations = conversations.filter(conv => {
    const matchesPlatform = platformFilter === 'all' || conv.contact.platform === platformFilter
    const matchesSearch = searchQuery === '' || 
      conv.contact.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.contact.phone?.includes(searchQuery)
    return matchesPlatform && matchesSearch
  })

  // Format time
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) {
      return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    } else if (days === 1) {
      return 'Hier'
    } else if (days < 7) {
      return date.toLocaleDateString('fr-FR', { weekday: 'short' })
    } else {
      return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
    }
  }

  if (loading) {
    return (
      <div className="min-h-[70vh] md:h-[calc(100vh-200px)] md:min-h-[500px] flex flex-col md:flex-row gap-4">
        {/* Conversations list skeleton */}
        <div className="w-full md:w-1/3 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100">
            <Skeleton className="h-7 w-28 mb-3" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="divide-y divide-gray-100">
            {[1, 2, 3, 4, 5].map((i) => (
              <SkeletonListItem key={i} />
            ))}
          </div>
        </div>
        {/* Chat area skeleton */}
        <div className="hidden md:flex flex-1 bg-white rounded-xl border border-gray-100 shadow-sm flex-col">
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <Skeleton variant="circular" width={64} height={64} className="mx-auto mb-4" />
              <Skeleton className="h-5 w-32 mx-auto mb-2" />
              <Skeleton className="h-4 w-48 mx-auto" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!businessId) {
    return (
      <EmptyState
        icon="🏢"
        title="Aucune entreprise"
        description="Créez d'abord une entreprise pour voir vos messages."
      />
    )
  }

  return (
    <div className="min-h-[70vh] md:h-[calc(100vh-200px)] md:min-h-[500px] flex flex-col md:flex-row gap-4 animate-fadeInUp">
      {/* Conversations List */}
      <div
        className={`w-full md:w-1/3 bg-white rounded-xl border border-gray-100 shadow-sm flex-col overflow-hidden ${
          selectedContact ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b border-gray-100">
          <h1 className="text-xl font-bold text-gray-900 mb-3">Messages</h1>
          
          {/* Search */}
          <input
            type="text"
            placeholder="Rechercher..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none mb-3"
          />
          
          {/* Platform Filter */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setPlatformFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                platformFilter === 'all' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Tous
            </button>
            {Object.entries(PLATFORM_LABELS).map(([value, label]) => (
              <button
                key={value}
                onClick={() => setPlatformFilter(value)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  platformFilter === value 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {PLATFORM_ICONS[value]} {label}
              </button>
            ))}
          </div>
        </div>

        {/* Conversations */}
        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            conversations.length === 0 ? (
              <EmptyMessages />
            ) : (
              <EmptyState
                icon="🔍"
                title="Aucune conversation trouvee"
                description="Aucune conversation ne correspond a votre recherche ou filtre."
              />
            )
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredConversations.map((conv) => (
                <button
                  key={conv.contact.id}
                  onClick={() => handleSelectConversation(conv)}
                  className={`w-full p-4 text-left hover:bg-gray-50 transition ${
                    selectedContact?.id === conv.contact.id ? 'bg-blue-50' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${PLATFORM_COLORS[conv.contact.platform] || 'bg-gray-100'}`}>
                      {PLATFORM_ICONS[conv.contact.platform] || ' '}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-gray-900 truncate">
                          {conv.contact.name || conv.contact.phone || 'Contact'}
                        </p>
                        {conv.lastMessage && (
                          <span className="text-xs text-gray-500 flex-shrink-0">
                            {formatTime(conv.lastMessage.sent_at)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p className="text-sm text-gray-600 truncate">
                          {conv.lastMessage?.content || 'Aucun message'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="bg-blue-600 text-white text-xs rounded-full px-2 py-0.5 flex-shrink-0">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Message Thread */}
      <div
        className={`flex-1 bg-white rounded-xl border border-gray-100 shadow-sm flex-col overflow-hidden ${
          selectedContact ? 'flex' : 'hidden md:flex'
        }`}
      >
        {selectedContact ? (
          <>
            {/* Thread Header */}
            <div className="p-4 border-b border-gray-100 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedContact(null)
                  setMessages([])
                  setAiSuggestions([])
                  setAiSuggestionError(null)
                  setAiSuggestionFallback(false)
                  setAiSuggestionRetryAfter(null)
                  setSendError(null)
                }}
                className="md:hidden rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Retour
              </button>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${PLATFORM_COLORS[selectedContact.platform] || 'bg-gray-100'}`}>
                {PLATFORM_ICONS[selectedContact.platform] || ' '}
              </div>
              <div>
                <p className="font-semibold text-gray-900">
                  {selectedContact.name || selectedContact.phone || 'Contact'}
                </p>
                <p className="text-sm text-gray-600">
                  {PLATFORM_LABELS[selectedContact.platform] || selectedContact.platform}
                  {selectedContact.phone && ` Â· ${selectedContact.phone}`}
                </p>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {loadingMessages ? (
                <div className="text-center py-8">
                  <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600"></div>
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Aucun message. Envoyez votre premier message !
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2 ${
                        msg.direction === 'outbound'
                          ? 'bg-blue-600 text-white rounded-br-md'
                          : 'bg-gray-100 text-gray-900 rounded-bl-md'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      <p
                        className={`text-xs mt-1 ${
                          msg.direction === 'outbound' ? 'text-blue-200' : 'text-gray-500'
                        }`}
                      >
                        {formatTime(msg.sent_at)}
                        {msg.direction === 'outbound' && (
                          <span className={`ml-2 ${STATUS_COLORS[msg.status] || 'text-blue-200'}`}>
                            Â· {STATUS_LABELS[msg.status] || msg.status}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Send Message */}
            <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-100">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerateReplySuggestions}
                  disabled={aiSuggesting || loadingMessages || messages.length === 0}
                  className="rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-medium text-purple-700 hover:bg-purple-100 disabled:opacity-60 disabled:cursor-not-allowed transition"
                >
                  {aiSuggesting ? 'Suggestions IA...' : 'Suggestions IA'}
                </button>

                {aiSuggestionFallback && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    Mode secours
                  </span>
                )}

                {aiSuggestionRetryAfter && aiSuggestionFallback && (
                  <span className="text-xs text-amber-700">
                    Reessayez dans {aiSuggestionRetryAfter}s
                  </span>
                )}
              </div>

              {aiSuggestions.length > 0 && (
                <div className="mb-3 grid gap-2">
                  {aiSuggestions.map((suggestion, index) => (
                    <button
                      key={`${suggestion.tone}-${index}`}
                      type="button"
                      onClick={() => setNewMessage(suggestion.text)}
                      className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left text-sm text-gray-700 hover:bg-blue-50 hover:border-blue-200 transition"
                    >
                      <span className="mr-2 inline-block rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-gray-500">
                        {suggestion.tone}
                      </span>
                      {suggestion.text}
                    </button>
                  ))}
                </div>
              )}

              {aiSuggestionError && (
                <p className="mb-2 text-xs text-red-600">{aiSuggestionError}</p>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Écrivez votre message..."
                  className="flex-1 rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  disabled={sending}
                />
                <button
                  type="submit"
                  disabled={sending || !newMessage.trim()}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  {sending ? '...' : 'Envoyer'}
                </button>
              </div>
              {sendError && (
                <p className="text-xs text-red-600 mt-2">{sendError}</p>
              )}
              <p className="text-xs text-gray-500 mt-2">
                Note: Les messages WhatsApp sont envoyes via l API si configuree. Les autres canaux restent en mode local.
              </p>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <p className="text-lg">Sélectionnez une conversation</p>
              <p className="text-sm mt-1">ou créez un contact pour commencer</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

