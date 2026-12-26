import { useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from './firebase'

export default function OfferChat({ offer, currentUser, otherName }) {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)

  const offerId = offer?.id
  const userId = currentUser?.uid
  const status = offer?.status || 'PENDING'
  const canChat = ['PENDING', 'ACCEPTED'].includes(status)

  useEffect(() => {
    if (!offerId || !userId || !canChat || !expanded) {
      setMessages([])
      setLoading(false)
      return undefined
    }

    setLoading(true)
    setError('')

    const messagesRef = collection(
      db,
      'offers',
      offerId,
      'messages'
    )

    const messagesQuery = query(
      messagesRef,
      orderBy('createdAt', 'asc')
    )

    const unsubscribe = onSnapshot(
      messagesQuery,
      (snapshot) => {
        setMessages(
          snapshot.docs.map((messageDoc) => ({
            id: messageDoc.id,
            ...messageDoc.data(),
          }))
        )
        setLoading(false)
      },
      (listenerError) => {
        console.error('MOVVAL chat listener error:', listenerError)
        setError('Unable to load messages. Please try again later.')
        setLoading(false)
      }
    )

    return unsubscribe
  }, [offerId, userId, canChat, expanded])

  async function handleSend(event) {
    event.preventDefault()

    const text = draft.trim()

    if (!text || !userId || !offerId || sending) return

    if (text.length > 2000) {
      setError('Messages must be 2,000 characters or fewer.')
      return
    }

    setSending(true)
    setError('')

    try {
      await addDoc(
        collection(db, 'offers', offerId, 'messages'),
        {
          senderId: userId,
          text,
          createdAt: serverTimestamp(),
        }
      )

      setDraft('')
    } catch (sendError) {
      console.error('MOVVAL message send error:', sendError)
      setError('Message could not be sent. Please try again.')
    } finally {
      setSending(false)
    }
  }

  if (!canChat) return null

  return (
    <section className="offer-chat" aria-label="Offer conversation">
      <div className="offer-chat-heading">
        <h4>Conversation</h4>
        <span>Chat with {otherName || 'the other participant'}</span>
      </div>

      <button
        type="button"
        className="offer-chat-toggle"
        aria-expanded={expanded}
        aria-controls={`offer-chat-content-${offerId}`}
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? 'Close conversation' : '💬 Open conversation'}
      </button>

      {expanded && (
        <div id={`offer-chat-content-${offerId}`}>
      <div className="offer-chat-messages" aria-live="polite">
        {loading ? (
          <p className="offer-chat-empty">Loading conversation...</p>
        ) : messages.length === 0 ? (
          <p className="offer-chat-empty offer-chat-empty-state">
            No messages yet. Send a message to discuss this booking, pickup or delivery.
          </p>
        ) : (
          messages.map((message) => {
            const ownMessage = message.senderId === userId

            return (
              <article
                className={`offer-chat-message ${
                  ownMessage ? 'own-message' : 'other-message'
                }`}
                key={message.id}
              >
                <strong>{ownMessage ? 'You' : (otherName || 'Participant')}</strong>

                <p>{message.text}</p>

                {message.createdAt?.toDate && (
                  <time>
                    {message.createdAt.toDate().toLocaleString()}
                  </time>
                )}
              </article>
            )
          })
        )}
      </div>

      {error && (
        <p className="offer-chat-error" role="alert">
          {error}
        </p>
      )}

      <form className="offer-chat-form" onSubmit={handleSend}>
        <label className="offer-chat-label" htmlFor={`chat-${offerId}`}>
          Write a message
        </label>

        <textarea
          id={`chat-${offerId}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Type your message here..."
          maxLength={2000}
          rows={3}
          required
          disabled={sending || loading}
        />

        <div className="offer-chat-footer">
          <span>{draft.length} / 2,000 characters</span>

          <button
            className="button button-primary"
            type="submit"
            disabled={sending || loading || !draft.trim()}
          >
            {sending ? 'Sending...' : 'Send message'}
          </button>
        </div>
      </form>
        </div>
      )}
    </section>
  )
}
