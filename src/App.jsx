import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  onAuthStateChanged
} from 'firebase/auth'
import { auth, db } from './firebase'
import {
  collection,
  addDoc,
  doc,
  setDoc,
  serverTimestamp,
  getDoc,
  getDocs,
  query,
  where,
  updateDoc,
  runTransaction,
  writeBatch,
  onSnapshot
} from 'firebase/firestore'
import OfferChat from './OfferChat'
import RouteMap from './RouteMap'
import { QRCodeSVG } from 'qrcode.react'
import './App.css'

const Icon = ({ name, size = 22 }) => {
  const paths = {
    truck: <><path d="M3 6h12v12H3z"/><path d="M15 10h4l3 4v4h-7z"/><circle cx="7.5" cy="19" r="2"/><circle cx="18.5" cy="19" r="2"/></>,
    arrow: <><path d="M7 17 17 7"/><path d="M7 7h10v10"/></>,
    package: <><path d="m12 3 9 5-9 5-9-5z"/><path d="M3 8v9l9 5 9-5V8"/><path d="M12 13v9"/></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    users: <><circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2"/><path d="M16 4a4 4 0 0 1 0 8M19 15a6 6 0 0 1 3 5v1"/></>,
    chart: <><path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-7"/></>,
    globe: <><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></>,
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

const formatMovvalTime = (timestamp) => {
  if (!timestamp) return "Time unavailable"

  const date = typeof timestamp.toDate === "function"
    ? timestamp.toDate()
    : new Date(timestamp)

  if (Number.isNaN(date.getTime())) return "Time unavailable"

  const options = { timeZone: "Africa/Harare" }
  const dateKey = new Intl.DateTimeFormat("en-CA", {
    ...options,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)

  const todayKey = new Intl.DateTimeFormat("en-CA", {
    ...options,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())

  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)

  const yesterdayKey = new Intl.DateTimeFormat("en-CA", {
    ...options,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(yesterday)

  const time = new Intl.DateTimeFormat("en-GB", {
    ...options,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date)

  if (dateKey === todayKey) return `Today · ${time}`
  if (dateKey === yesterdayKey) return `Yesterday · ${time}`

  const day = new Intl.DateTimeFormat("en-GB", {
    ...options,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)

  return `${day} · ${time}`
}

const services = [
  {
    icon: 'package',
    number: '01',
    title: 'Post a move',
    text: 'Tell us what you need moved, where it needs to go, and when.',
    action: 'Start a request',
    href: '#get-started',
  },
  {
    icon: 'truck',
    number: '02',
    title: 'Find transport jobs',
    text: 'Discover customer requests, submit offers and grow your transport business.',
    action: 'Explore opportunities',
    href: '#transporters',
  },
  {
    icon: 'pin',
    number: '03',
    title: 'Track a delivery',
    text: 'Access your booking and follow available delivery updates.',
    action: 'View tracking options',
    href: '#tracking',
  },
]

const benefits = [
  {
    icon: 'users',
    title: 'Choice that works for you',
    text: 'Customers compare transporter offers, while transporters find jobs that suit their services.',
  },
  {
    icon: 'shield',
    title: 'Confidence at every step',
    text: 'Clear booking details and delivery information help customers and transporters stay on the same page.',
  },
  {
    icon: 'clock',
    title: 'Your move, your schedule',
    text: 'Manage move requests, offers and bookings in one place, at a pace that suits you.',
  },
]

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [role, setRole] = useState('customer')
  const [pricingAudience, setPricingAudience] = useState('customer')
  const [pricingProfile, setPricingProfile] = useState(null)
  const [notice, setNotice] = useState('')
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authName, setAuthName] = useState('')
  const [authPhone, setAuthPhone] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [accountType, setAccountType] = useState("INDIVIDUAL")
  const [businessName, setBusinessName] = useState("")
  const [businessCategory, setBusinessCategory] = useState("")
  const [authBusy, setAuthBusy] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [currentUser, setCurrentUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)

  // Authenticated workflows use the role saved in Firestore.
  const activeRole = !currentUser
    ? role
    : pricingProfile?.role === "TRANSPORTER"
      ? "transporter"
      : pricingProfile?.role === "CUSTOMER"
        ? "customer"
        : null
  const [qrBusinessId, setQrBusinessId] = useState("")
  const [qrBusiness, setQrBusiness] = useState(null)
  const [qrBusinessLoading, setQrBusinessLoading] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveBusy, setMoveBusy] = useState(false)
  const [moveMessage, setMoveMessage] = useState("")
  const [movePickup, setMovePickup] = useState("")
  const [moveDestination, setMoveDestination] = useState("")
  const [moveGoods, setMoveGoods] = useState("")
  const [moveBudget, setMoveBudget] = useState("")
  const [movePickupLatitude, setMovePickupLatitude] = useState(null)
  const [movePickupLongitude, setMovePickupLongitude] = useState(null)
  const [moveDestinationLatitude, setMoveDestinationLatitude] = useState(null)
  const [moveDestinationLongitude, setMoveDestinationLongitude] = useState(null)
  const [customerRoutePreview, setCustomerRoutePreview] = useState(null)
  const [customerRoutePreviewBusy, setCustomerRoutePreviewBusy] = useState(false)
  const [customerRoutePreviewError, setCustomerRoutePreviewError] = useState("")
  const [customerRoutePreviewExpanded, setCustomerRoutePreviewExpanded] = useState(false)
  const customerRoutePreviewRequest = useRef(0)
  const [destinationGpsBusy, setDestinationGpsBusy] = useState(false)
  const [destinationGpsMessage, setDestinationGpsMessage] = useState("")
  const [pickupGpsBusy, setPickupGpsBusy] = useState(false)
  const [pickupGpsMessage, setPickupGpsMessage] = useState("")
  const [pickupSuggestions, setPickupSuggestions] = useState([])
  const [destinationSuggestions, setDestinationSuggestions] = useState([])
  const [pickupSearchBusy, setPickupSearchBusy] = useState(false)
  const [destinationSearchBusy, setDestinationSearchBusy] = useState(false)


  const [customerOpen, setCustomerOpen] = useState(false)
  const [customerTab, setCustomerTab] = useState("moves")
  const [customerBusy, setCustomerBusy] = useState(false)
  const [customerMessage, setCustomerMessage] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [customerAccountType, setCustomerAccountType] = useState("INDIVIDUAL")
  const [customerBusinessName, setCustomerBusinessName] = useState("")
  const [customerBusinessCategory, setCustomerBusinessCategory] = useState("")
  const [businessPickupAddress, setBusinessPickupAddress] = useState("")
  const [businessLinkBusy, setBusinessLinkBusy] = useState(false)
  const [businessLinkMessage, setBusinessLinkMessage] = useState("")
  const [businessDeliveryUrl, setBusinessDeliveryUrl] = useState("")

  const [customerPhoneBusy, setCustomerPhoneBusy] = useState(false)
  const [customerMoves, setCustomerMoves] = useState([])
  const [customerOffers, setCustomerOffers] = useState([])
  const [customerTracking, setCustomerTracking] = useState({})
  const [customerOfferMapOpen, setCustomerOfferMapOpen] = useState({})
  const [customerTrackingRoutes, setCustomerTrackingRoutes] = useState({})
  const [customerTrackingCoordinates, setCustomerTrackingCoordinates] = useState({})
  const [customerTrackingRouteErrors, setCustomerTrackingRouteErrors] = useState({})


  const [customerActionBusy, setCustomerActionBusy] = useState("")
  const [incomingOfferAlert, setIncomingOfferAlert] = useState(null)
const [customerLiveAlert, setCustomerLiveAlert] = useState(null)

useEffect(() => {
  if (customerLiveAlert?.phase !== "BOOKED") return
  const timer = window.setTimeout(() => setCustomerLiveAlert(null), 4500)
  return () => window.clearTimeout(timer)
}, [customerLiveAlert?.phase, customerLiveAlert?.moveId])

  const [highlightedOfferId, setHighlightedOfferId] = useState("")


  const [transporterOpen, setTransporterOpen] = useState(false)
  const [transporterTab, setTransporterTab] = useState("jobs")
  const [transporterSubscription, setTransporterSubscription] = useState(null)
  const [transporterPaymentBusy, setTransporterPaymentBusy] = useState(false)
  const [transporterBusy, setTransporterBusy] = useState(false)
  const [transporterMessage, setTransporterMessage] = useState("")
  const [transporterJobs, setTransporterJobs] = useState([])
  const [roadRoutes, setRoadRoutes] = useState({})
  const [routeMapJobId, setRouteMapJobId] = useState("")
  const [roadRouteBusy, setRoadRouteBusy] = useState("")
  const [transporterOffers, setTransporterOffers] = useState([])
  const [acceptedOfferAlert, setAcceptedOfferAlert] = useState(null)
  const [highlightedAcceptedOfferId, setHighlightedAcceptedOfferId] = useState("")
  const [transporterPhone, setTransporterPhone] = useState("")
  const [transporterName, setTransporterName] = useState("")
  const [transporterOperatingLocation, setTransporterOperatingLocation] = useState("")
  const [transporterVehicleType, setTransporterVehicleType] = useState("")
  const [transporterCarryingCapacity, setTransporterCarryingCapacity] = useState("")
  const [transporterNationalId, setTransporterNationalId] = useState("")
  const [transporterDriversLicence, setTransporterDriversLicence] = useState("")
  const [transporterAvailability, setTransporterAvailability] = useState("AVAILABLE")
  const [transporterLatitude, setTransporterLatitude] = useState(null)
  const [transporterLongitude, setTransporterLongitude] = useState(null)
  const [transporterGpsBusy, setTransporterGpsBusy] = useState(false)
  const [transporterGpsMessage, setTransporterGpsMessage] = useState("")

  const [offerMove, setOfferMove] = useState(null)
  const [offerPrice, setOfferPrice] = useState("")
  const [offerPickupTime, setOfferPickupTime] = useState("")
  const [offerMessage, setOfferMessage] = useState("")
  const [offerBusy, setOfferBusy] = useState(false)


  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setPricingProfile(user ? undefined : null)
      setCurrentUser(user)
      setAuthReady(true)
    })
  }, [])
  // Load the authenticated user's saved profile.
  // Retry briefly because registration and the first auth event can overlap.
  useEffect(() => {
    if (!currentUser) {
      setPricingProfile(null)
      return
    }

    let active = true
    setPricingProfile(undefined)

    const loadProfile = async () => {
      try {
        for (let attempt = 0; attempt < 6; attempt++) {
          const snapshot = await getDoc(doc(db, "users", currentUser.uid))

          if (snapshot.exists()) {
            if (active) setPricingProfile(snapshot.data())
            return
          }

          if (attempt < 5) {
            await new Promise(resolve => setTimeout(resolve, 500))
          }
        }

        if (active) {
          console.error("MOVVAL profile document was not found after retries.")

          setPricingProfile({})
        }
      } catch (error) {
        console.error("MOVVAL homepage profile read failed:", error)
        if (active) setPricingProfile({})
      }
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [currentUser])


  // Detect a business delivery QR link.
  useEffect(() => {
    const businessId = new URLSearchParams(window.location.search).get("delivery")
    if (businessId) setQrBusinessId(businessId)
  }, [])

  // Load the public business details attached to the QR link.
  useEffect(() => {
    if (!qrBusinessId) return

    let active = true
    setQrBusinessLoading(true)

    getDoc(doc(db, "publicBusinesses", qrBusinessId))
      .then((snapshot) => {
        if (!active) return

        if (snapshot.exists()) {
          setQrBusiness({ id: snapshot.id, ...snapshot.data() })
        } else {
          setMoveMessage("This business delivery link is invalid or unavailable.")
        }
      })
      .catch((error) => {
        console.error("MOVVAL QR business lookup failed:", error)
        if (active) setMoveMessage("Could not load this business delivery link.")
      })
      .finally(() => {
        if (active) setQrBusinessLoading(false)
      })

    return () => {
      active = false
    }
  }, [qrBusinessId])

  // Continue to the existing request form after authentication is ready.
  useEffect(() => {
    if (!qrBusiness || !authReady) return

    setMovePickup(qrBusiness.pickupAddress || "")
    setMoveMessage("")

    if (currentUser) {
      setAuthOpen(false)
      setMoveOpen(true)
    } else {
      setAuthMode("login")
      setAuthMessage("")
      setAuthOpen(true)
    }
  }, [qrBusiness, authReady, currentUser])

  // Load the customer's saved phone number when their workspace opens.
  useEffect(() => {
    if (!currentUser) return

    let active = true

    getDoc(doc(db, "users", currentUser.uid))
      .then((snapshot) => {
        if (active && snapshot.exists()) {
          const profile = snapshot.data()

          setCustomerPhone(profile.phone || "")
          setCustomerAccountType(profile.accountType || "INDIVIDUAL")
          setCustomerBusinessName(profile.businessName || "")
          setCustomerBusinessCategory(profile.businessCategory || "")
          if (profile.accountType === "BUSINESS") {
            getDocs(query(
              collection(db, "publicBusinesses"),
              where("ownerUid", "==", currentUser.uid)
            )).then((businessSnapshot) => {
              if (active && !businessSnapshot.empty) {
                setBusinessPickupAddress(
                  businessSnapshot.docs[0].data().pickupAddress || ""
                )
              }
            }).catch((error) => {
              console.error("MOVVAL business delivery-link load failed:", error)
            })
          }
        }
      })
      .catch((error) => {
        console.error("MOVVAL customer profile load failed:", error)
      })

    return () => {
      active = false
    }
  }, [currentUser])

  // Live marketplace alerts: incoming customer offers and transporter decisions.
  const liveOfferStatuses = useRef(new Map())

  useEffect(() => {
    if (!currentUser || !activeRole) {
      liveOfferStatuses.current.clear()
      return
    }

    let initialized = false
    liveOfferStatuses.current.clear()

    const offersQuery = activeRole === "transporter"
      ? query(
          collection(db, "offers"),
          where("transporterId", "==", currentUser.uid)
        )
      : query(
          collection(db, "offers"),
          where("customerId", "==", currentUser.uid)
        )

    const unsubscribe = onSnapshot(
      offersQuery,
      (snapshot) => {
        // Keep customer offers synchronized with Firestore in real time.
        if (activeRole === "customer") {
          const liveOffers = snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data()
          }))

          liveOffers.sort((a, b) =>
            (b.createdAt?.toMillis?.() || 0) -
            (a.createdAt?.toMillis?.() || 0)
          )

          setCustomerOffers(liveOffers)
        }
        if (!initialized) {
          snapshot.docs.forEach((item) => {
            liveOfferStatuses.current.set(item.id, item.data().status)
          })
          initialized = true
          return
        }

        snapshot.docChanges().forEach((change) => {
          const offer = change.doc.data()
          const previousStatus = liveOfferStatuses.current.get(change.doc.id)
          const currentStatus = offer.status

          liveOfferStatuses.current.set(change.doc.id, currentStatus)

          if (activeRole === "customer" && change.type === "added") {
          const price = offer.price ? ` for ${offer.price}` : ""
          setIncomingOfferAlert({ id: change.doc.id, ...offer })
          showNotice(
            `New offer received${price} from ${offer.transporterName || "a transporter"}. View it now.`
          )
          return
        }

          if (activeRole === "transporter" && change.type === "modified" &&
              previousStatus === "PENDING" &&
              ["ACCEPTED", "DECLINED", "WITHDRAWN"].includes(currentStatus)) {
            const messages = {
              ACCEPTED: "Good news! Your transport offer was accepted.",
              DECLINED: "Your transport offer was declined.",
              WITHDRAWN: "Your offer is no longer active."
            }
            if (currentStatus === "ACCEPTED") {
            setAcceptedOfferAlert({ id: change.doc.id, ...offer })
          }
          showNotice(messages[currentStatus])
          }
        })
      },
      (error) => {
        console.error("MOVVAL live offer alerts failed:", error)
      }
    )

    return () => unsubscribe()
  }, [currentUser, activeRole])

  // Private live GPS publishing for verified active bookings.
  useEffect(() => {
    if (!currentUser || activeRole !== "transporter") return
    if (!navigator.geolocation) return

    let disposed = false
    let watchId = null
    let lastPublishedAt = 0
    const activeBookingIds = new Set()
    const moveUnsubscribers = new Map()

    const stopGpsWatcher = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId)
        watchId = null
      }
    }

    const syncGpsWatcher = () => {
      if (disposed) return

      if (activeBookingIds.size > 0) {
        if (watchId !== null) return

        watchId = navigator.geolocation.watchPosition(
          (position) => {
            const now = Date.now()
            if (now - lastPublishedAt < 15000) return
            lastPublishedAt = now

            const latitude = position.coords.latitude
            const longitude = position.coords.longitude

            activeBookingIds.forEach((bookingId) => {
              setDoc(
                doc(db, "bookings", bookingId, "tracking", "current"),
                {
                  transporterId: currentUser.uid,
                  latitude,
                  longitude,
                  updatedAt: serverTimestamp()
                },
                { merge: true }
              ).catch((error) => {
                console.error(
                  "MOVVAL live GPS publishing failed:",
                  bookingId,
                  error
                )
              })
            })
          },
          (error) => {
            console.error("MOVVAL live GPS watcher failed:", error)
            stopGpsWatcher()
          },
          {
            enableHighAccuracy: true,
            maximumAge: 10000,
            timeout: 20000
          }
        )
      } else {
        stopGpsWatcher()
      }
    }

    const bookingsQuery = query(
      collection(db, "bookings"),
      where("transporterId", "==", currentUser.uid)
    )

    const unsubscribeBookings = onSnapshot(
      bookingsQuery,
      (snapshot) => {
        const bookingIds = new Set(
          snapshot.docs
            .filter((bookingDoc) => {
              const booking = bookingDoc.data()
              return (
                booking.transporterId === currentUser.uid &&
                booking.moveId === bookingDoc.id
              )
            })
            .map((bookingDoc) => bookingDoc.id)
        )

        for (const [moveId, unsubscribe] of moveUnsubscribers) {
          if (!bookingIds.has(moveId)) {
            unsubscribe()
            moveUnsubscribers.delete(moveId)
            activeBookingIds.delete(moveId)
          }
        }

        bookingIds.forEach((moveId) => {
          if (moveUnsubscribers.has(moveId)) return

          const unsubscribeMove = onSnapshot(
            doc(db, "moves", moveId),
            (moveSnap) => {
              if (!moveSnap.exists()) {
                activeBookingIds.delete(moveId)
                syncGpsWatcher()
                return
              }

              const move = moveSnap.data()
              const isActive =
                move.transporterId === currentUser.uid &&
                ["BOOKED", "PICKUP_CONFIRMED"].includes(move.status)

              if (isActive) {
                activeBookingIds.add(moveId)
              } else {
                activeBookingIds.delete(moveId)
              }

              syncGpsWatcher()
            },
            (error) => {
              console.error(
                "MOVVAL assigned move listener failed:",
                moveId,
                error
              )
              activeBookingIds.delete(moveId)
              syncGpsWatcher()
            }
          )

          moveUnsubscribers.set(moveId, unsubscribeMove)
        })

        syncGpsWatcher()
      },
      (error) => {
        console.error("MOVVAL booking tracking listener failed:", error)
        activeBookingIds.clear()
        syncGpsWatcher()
      }
    )

    return () => {
      disposed = true
      activeBookingIds.clear()
      stopGpsWatcher()
      unsubscribeBookings()
      moveUnsubscribers.forEach((unsubscribe) => unsubscribe())
      moveUnsubscribers.clear()
    }
  }, [currentUser, activeRole])

  // MOVVAL customer booked-route loader.
  useEffect(() => {
    if (!currentUser || activeRole !== "customer") return

    let cancelled = false

    const activeMoves = customerMoves.filter((move) =>
      ["BOOKED", "PICKUP_CONFIRMED"].includes(move.status)
    )

    const loadRoutes = async () => {
      const token = await currentUser.getIdToken()

      await Promise.all(activeMoves.map(async (move) => {
        try {
          const hasStoredCoordinates = [
            move.pickupLatitude,
            move.pickupLongitude,
            move.destinationLatitude,
            move.destinationLongitude
          ].every(value =>
            value !== null &&
            value !== undefined &&
            value !== "" &&
            Number.isFinite(Number(value)) &&
            Number(value) !== 0
          )

          let pickupLatitude = hasStoredCoordinates ? Number(move.pickupLatitude) : NaN
          let pickupLongitude = hasStoredCoordinates ? Number(move.pickupLongitude) : NaN
          let destinationLatitude = hasStoredCoordinates ? Number(move.destinationLatitude) : NaN
          let destinationLongitude = hasStoredCoordinates ? Number(move.destinationLongitude) : NaN

          const validCoordinates =
            Number.isFinite(pickupLatitude) &&
            Number.isFinite(pickupLongitude) &&
            Number.isFinite(destinationLatitude) &&
            Number.isFinite(destinationLongitude) &&
            Math.abs(pickupLatitude) <= 90 &&
            Math.abs(destinationLatitude) <= 90 &&
            Math.abs(pickupLongitude) <= 180 &&
            Math.abs(destinationLongitude) <= 180

          if (!validCoordinates) {
            if (!move.pickup?.trim() || !move.destination?.trim()) {
              throw new Error("Pickup or destination address is missing.")
            }

            const resolveResponse = await fetch(
              "https://movval-routing.brightdeltta.workers.dev/resolve",
              {
                method: "POST",
                headers: {
                  "Authorization": `Bearer ${token}`,
                  "Content-Type": "application/json"
                },
                body: JSON.stringify({
                  pickup: move.pickup,
                  destination: move.destination
                })
              }
            )

            const resolved = await resolveResponse.json()

            if (!resolveResponse.ok || !resolved.success) {
              throw new Error(resolved.error || "Could not resolve saved addresses.")
            }

            pickupLatitude = Number(resolved.pickupLatitude)
            pickupLongitude = Number(resolved.pickupLongitude)
            destinationLatitude = Number(resolved.destinationLatitude)
            destinationLongitude = Number(resolved.destinationLongitude)
          }

          if (
            !Number.isFinite(pickupLatitude) ||
            !Number.isFinite(pickupLongitude) ||
            !Number.isFinite(destinationLatitude) ||
            !Number.isFinite(destinationLongitude) ||
            Math.abs(pickupLatitude) > 90 ||
            Math.abs(destinationLatitude) > 90 ||
            Math.abs(pickupLongitude) > 180 ||
            Math.abs(destinationLongitude) > 180
          ) {
            throw new Error("Resolved coordinates are invalid.")
          }

          const response = await fetch(
            "https://movval-routing.brightdeltta.workers.dev/route",
            {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                pickup: {
                  latitude: pickupLatitude,
                  longitude: pickupLongitude
                },
                destination: {
                  latitude: destinationLatitude,
                  longitude: destinationLongitude
                }
              })
            }
          )

          const route = await response.json()

          if (!response.ok || !route.success || !route.routeGeometry) {
            throw new Error([route.error, route.details].filter(Boolean).join(": ") || "Road route unavailable.")
          }

          if (!cancelled) {
            setCustomerTrackingCoordinates((previous) => ({
              ...previous,
              [move.id]: {
                pickupLatitude,
                pickupLongitude,
                destinationLatitude,
                destinationLongitude
              }
            }))

            setCustomerTrackingRoutes((previous) => ({
              ...previous,
              [move.id]: route.routeGeometry
            }))
          }
        } catch (error) {
          console.error(
            "MOVVAL customer booked route failed:",
            move.id,
            error
          )
          if (!cancelled) {
            setCustomerTrackingRouteErrors((previous) => ({
              ...previous,
              [move.id]: error.message || "Route unavailable."
            }))
          }
        }
      }))
    }

    loadRoutes().catch((error) => {
      console.error("MOVVAL customer route loading failed:", error)
    })

    return () => {
      cancelled = true
    }
  }, [currentUser, activeRole, customerMoves])

  // Subscribe customers to private live locations for active bookings.
  useEffect(() => {
    if (!currentUser || activeRole !== "customer") {
      setCustomerTracking({})
      return
    }

    const activeMoves = customerMoves.filter((move) =>
      ["BOOKED", "PICKUP_CONFIRMED"].includes(move.status)
    )

    const activeIds = new Set(activeMoves.map((move) => move.id))
    const unsubscribers = activeMoves.map((move) =>
      onSnapshot(
        doc(db, "bookings", move.id, "tracking", "current"),
        (snapshot) => {
          if (!snapshot.exists()) {
            setCustomerTracking((previous) => {
              const next = { ...previous }
              delete next[move.id]
              return next
            })
            return
          }

          const tracking = snapshot.data()
          const latitude = Number(tracking.latitude)
          const longitude = Number(tracking.longitude)

          if (
            tracking.transporterId !== move.transporterId ||
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            Math.abs(latitude) > 90 ||
            Math.abs(longitude) > 180
          ) {
            return
          }

          setCustomerTracking((previous) => ({
            ...previous,
            [move.id]: {
              latitude,
              longitude,
              updatedAt: tracking.updatedAt || null
            }
          }))
        },
        (error) => {
          console.error(
            "MOVVAL customer live tracking listener failed:",
            move.id,
            error
          )
        }
      )
    )

    setCustomerTracking((previous) => {
      const next = {}
      activeIds.forEach((id) => {
        if (previous[id]) next[id] = previous[id]
      })
      return next
    })

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [currentUser, activeRole, customerMoves])

  const openAuth = (mode = 'login') => {
    setAuthMode(mode)
    setAuthMessage('')
    setAuthOpen(true)
    closeMenu()
  }

  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    setAuthBusy(true)
    setAuthMessage('')

    try {
      if (authMode === 'register') {
        if (
          accountType === "BUSINESS" &&
          (!businessName.trim() || !businessCategory)
        ) {
          setAuthMessage('Please enter your business name and category.')
          return
        }

        const result = await createUserWithEmailAndPassword(
          auth,
          authEmail.trim(),
          authPassword
        )

        if (authName.trim()) {
          await updateProfile(result.user, {
            displayName: authName.trim()
          })
        }

        await setDoc(doc(db, 'users', result.user.uid), {
          uid: result.user.uid,
          role: role === 'transporter' ? 'TRANSPORTER' : 'CUSTOMER',
          name: authName.trim(),
          phone: authPhone.trim(),
          accountType,
          ...(accountType === "BUSINESS" && {
            businessName: businessName.trim(),
            businessCategory
          }),
          createdAt: serverTimestamp(),
          status: 'active'
        })

          if (role !== 'transporter') {
            setCustomerAccountType(accountType)
            setCustomerBusinessName(
              accountType === "BUSINESS" ? businessName.trim() : ""
            )
            setCustomerBusinessCategory(
              accountType === "BUSINESS" ? businessCategory : ""
            )
            setCustomerPhone(authPhone.trim())
          }


        setPricingProfile({
          uid: result.user.uid,
          role: role === 'transporter' ? 'TRANSPORTER' : 'CUSTOMER',
          name: authName.trim(),
          phone: authPhone.trim(),
          accountType,
          ...(accountType === "BUSINESS" && {
            businessName: businessName.trim(),
            businessCategory
          }),
          status: 'active'
        })
        setAuthMessage('Account and profile created successfully!')
      } else {
        await signInWithEmailAndPassword(
          auth,
          authEmail.trim(),
          authPassword
        )
        setAuthMessage('Signed in successfully!')
      }
    } catch (error) {
      const messages = {
        'auth/email-already-in-use': 'This email already has an account. Please sign in.',
        'auth/invalid-email': 'Please enter a valid email address.',
        'auth/weak-password': 'Choose a password with at least 6 characters.',
        'auth/invalid-credential': 'Email or password is incorrect.',
        'auth/network-request-failed': 'Network error. Check your internet connection.',
        'auth/too-many-requests': 'Too many attempts. Please try again later.',
        'auth/operation-not-allowed': 'Email/password sign-in is not enabled in Firebase.'
      }

      console.error('MOVVAL AUTH ERROR:', error.code, error.message)
      setAuthMessage(
        `${error.code || 'unknown-error'}: ${error.message || 'Authentication failed'}`
      )
    } finally {
      setAuthBusy(false)
    }
  }

  useEffect(() => {
    if (!transporterOpen || transporterTab !== "jobs" || !offerMove) {
      return
    }

    const timer = window.setTimeout(() => {
      document.getElementById("make-offer")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      })
    }, 100)

    return () => window.clearTimeout(timer)
  }, [transporterOpen, transporterTab, offerMove])

  const loadCustomerWorkspace = async () => {
    if (!currentUser) {
      openAuth("login")
      return
    }

    setCustomerBusy(true)
    setCustomerMessage("")

    try {
      const movesQuery = query(
        collection(db, "moves"),
        where("customerId", "==", currentUser.uid)
      )

      const offersQuery = query(
        collection(db, "offers"),
        where("customerId", "==", currentUser.uid)
      )

      const [movesSnap, offersSnap] = await Promise.all([
        getDocs(movesQuery),
        getDocs(offersQuery)
      ])

      const moves = movesSnap.docs.map(item => ({
        id: item.id,
        ...item.data()
      }))

      const offers = offersSnap.docs.map(item => ({
        id: item.id,
        ...item.data()
      }))

      moves.sort((a, b) =>
        (b.createdAt?.toMillis?.() || 0) -
        (a.createdAt?.toMillis?.() || 0)
      )

      offers.sort((a, b) =>
        (b.createdAt?.toMillis?.() || 0) -
        (a.createdAt?.toMillis?.() || 0)
      )

      setCustomerMoves(moves)
      setCustomerOffers(offers)
    } catch (error) {
      console.error("MOVVAL customer workspace failed:", error)
      setCustomerMessage(
        error.code === "permission-denied"
          ? "Firebase denied access to your moves or offers. Existing security rules have not been changed."
          : "Could not load your moves and offers. Please check your connection and try again."
      )
    } finally {
      setCustomerBusy(false)
    }
  }

  const handleCustomerPhoneSave = async (event) => {
    event.preventDefault()
    if (!currentUser) {
      openAuth("login")
      return
    }

    const phone = customerPhone.trim()
    if (!phone) {
      setCustomerMessage("Enter your phone number before saving.")
      return
    }

    setCustomerPhoneBusy(true)
    setCustomerMessage("")
    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        phone,
        role: "CUSTOMER"
      })
      setCustomerPhone(phone)
      setCustomerMessage("Phone number saved. You can now accept an offer.")
    } catch (error) {
      console.error("MOVVAL customer phone save failed:", error)
      setCustomerMessage(
        error.code === "permission-denied"
          ? "Firebase denied this profile update. No security rules were changed."
          : "Could not save your phone number. Please try again."
      )
    } finally {
      setCustomerPhoneBusy(false)
    }
  }

  const handleCustomerOfferDecision = async (move, offer, decision) => {
    if (!currentUser) {
      openAuth("login")
      return
    }

    if (!move?.id || !offer?.id || offer.moveId !== move.id) {
      setCustomerMessage("This offer could not be verified. Refresh and try again.")
      return
    }

    if (!["ACCEPTED", "DECLINED"].includes(decision)) {
      return
    }

    if (move.customerId !== currentUser.uid) {
      setCustomerMessage("Only the customer who posted this move can decide on its offers.")
      return
    }

    if (move.status !== "OPEN_FOR_OFFERS" || offer.status !== "PENDING") {
      setCustomerMessage("This move or offer has already changed. Refresh to see the latest status.")
      await loadCustomerWorkspace()
      return
    }

    const actionKey = `${move.id}:${offer.id}`
    setCustomerActionBusy(actionKey)
    setCustomerMessage("")
    let competingOffersUpdateFailed = false

    try {
      if (decision === "DECLINED") {
        await updateDoc(doc(db, "offers", offer.id), {
          status: "DECLINED"
        })
      } else {
        const moveRef = doc(db, "moves", move.id)
        const offerRef = doc(db, "offers", offer.id)
        const profileRef = doc(db, "users", currentUser.uid)
        const bookingRef = doc(db, "bookings", move.id)

        await runTransaction(db, async (transaction) => {
          // Read every document before making any writes.
          const [moveSnap, offerSnap, profileSnap] = await Promise.all([
            transaction.get(moveRef),
            transaction.get(offerRef),
            transaction.get(profileRef)
          ])

          if (!moveSnap.exists()) {
            throw new Error("MOVE_DOCUMENT_MISSING")
          }

          if (!offerSnap.exists()) {
            throw new Error("OFFER_DOCUMENT_MISSING")
          }

          if (!profileSnap.exists()) {
            throw new Error("CUSTOMER_PROFILE_MISSING")
          }

          const freshMove = moveSnap.data()
          const freshOffer = offerSnap.data()
          const profile = profileSnap.data()

          if (freshMove.customerId !== currentUser.uid) {
            throw new Error("NOT_MOVE_OWNER")
          }

          if (freshOffer.customerId !== currentUser.uid ||
              freshOffer.moveId !== move.id ||
              freshOffer.transporterId == null) {
            throw new Error("OFFER_MISMATCH")
          }

          if (freshMove.status !== "OPEN_FOR_OFFERS" ||
              freshOffer.status !== "PENDING") {
            throw new Error("BOOKING_ALREADY_CHANGED")
          }

          const customerName = typeof profile.name === "string"
            ? profile.name.trim()
            : ""
          const customerPhone = typeof profile.phone === "string"
            ? profile.phone.trim()
            : ""

          if (!customerName || !customerPhone) {
            throw new Error("CUSTOMER_PROFILE_INCOMPLETE")
          }

          if (typeof freshOffer.transporterName !== "string" ||
              typeof freshOffer.transporterPhone !== "string") {
            throw new Error("TRANSPORTER_DETAILS_MISSING")
          }

          transaction.update(moveRef, {
            status: "BOOKED",
            acceptedOfferId: offer.id,
            transporterId: freshOffer.transporterId,
            customerName,
            customerPhone,
            transporterName: freshOffer.transporterName,
            transporterPhone: freshOffer.transporterPhone
          })

          transaction.update(offerRef, {
            status: "ACCEPTED"
          })

          transaction.set(bookingRef, {
            moveId: move.id,
            offerId: offer.id,
            customerId: currentUser.uid,
            transporterId: freshOffer.transporterId,
            price: freshOffer.price,
            status: "BOOKED",
            createdAt: serverTimestamp()
          })
        })

        // Mark competing pending offers after the booking succeeds.
        try {
          const customerOffersQuery = query(
            collection(db, "offers"),
            where("customerId", "==", currentUser.uid)
          )
          const customerOffersSnap = await getDocs(customerOffersQuery)

          const competingOffers = customerOffersSnap.docs.filter((item) => {
            const data = item.data()
            return data.moveId === move.id && data.status === "PENDING"
          })

          if (competingOffers.length > 0) {
            const batch = writeBatch(db)
            competingOffers.forEach((item) => {
              batch.update(item.ref, { status: "NOT_SELECTED" })
            })
            await batch.commit()
          }
        } catch (error) {
          console.error("MOVVAL competing offers update failed:", error)
          competingOffersUpdateFailed = true
        }
      }

      if (decision === "ACCEPTED") {
          setCustomerLiveAlert((current) =>
            current?.moveId === move.id
              ? { ...current, phase: "BOOKED", transporterName: offer.transporterName }
              : current
          )
        }
        setCustomerMessage(
        decision === "ACCEPTED"
          ? competingOffersUpdateFailed
            ? "Your move is booked, but some other offers could not be closed. Please contact support."
            : "Offer accepted. Your move is FULLY BOOKED."
          : "Offer declined successfully."
      )

      await loadCustomerWorkspace()
    } catch (error) {
      console.error("MOVVAL offer decision failed:", error)

      const messages = {
        "BOOKING_DOCUMENT_MISSING": "The move, offer, or customer profile could not be found.",
        "MOVE_DOCUMENT_MISSING": "The move document could not be found.",
        "OFFER_DOCUMENT_MISSING": "The offer document could not be found.",
        "CUSTOMER_PROFILE_MISSING": "Your customer profile document is missing. Please check your profile.",
        "NOT_MOVE_OWNER": "Only the customer who posted this move can book it.",
        "OFFER_MISMATCH": "This offer does not match your move.",
        "BOOKING_ALREADY_CHANGED": "This move or offer has already changed. Refresh and review the latest status.",
        "CUSTOMER_PROFILE_INCOMPLETE": "Please complete your customer name and phone number in your profile before accepting an offer.",
        "TRANSPORTER_DETAILS_MISSING": "The transporter details are incomplete. Please contact support."
      }

      setCustomerMessage(
        messages[error.message] ||
        (error.code === "permission-denied"
          ? "Firebase denied this decision under the current security rules. No rules were changed."
          : `Acceptance error [${error.code || "unknown"}]: ${error.message || "No error details available"}`)
      )
    } finally {
      setCustomerActionBusy("")
    }
  }

  const handleCustomerDeliveryConfirmation = async (move) => {
    if (
      !currentUser ||
      !move?.id ||
      move.customerId !== currentUser.uid ||
      move.status !== "DELIVERY_AWAITING_CONFIRMATION" ||
      customerActionBusy
    ) return

    setCustomerActionBusy(`delivery:${move.id}`)
    setCustomerMessage("")

    try {
      await updateDoc(doc(db, "moves", move.id), {
        status: "DELIVERED"
      })
      await loadCustomerWorkspace()
      setCustomerMessage("Delivery confirmed. Thank you.")
    } catch (error) {
      console.error("MOVVAL delivery confirmation failed:", error)
      setCustomerMessage("Could not confirm receipt. Please try again.")
    } finally {
      setCustomerActionBusy("")
    }
  }

  const capturePickupLocation = () => {
    if (!navigator.geolocation) {
      setPickupGpsMessage("Location services are not supported by this browser.")
      return
    }

    setPickupGpsBusy(true)
    setPickupGpsMessage("Getting your pickup location...")

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setMovePickup("My current location")
        setPickupSuggestions([])
        setMovePickupLatitude(position.coords.latitude)
        setMovePickupLongitude(position.coords.longitude)
        setPickupGpsMessage("Pickup GPS location captured successfully.")
        setPickupGpsBusy(false)
      },
      (error) => {
        console.error("MOVVAL pickup GPS failed:", error)
        setPickupGpsMessage(
          error.code === 1
            ? "Location permission denied. You can still enter your pickup manually."
            : "Could not get your location. Please enter your pickup manually."
        )
        setPickupGpsBusy(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000
      }
    )
  }

  const captureDestinationLocation = () => {
    if (!navigator.geolocation) {
      setDestinationGpsMessage("Location services are not supported by this browser.")
      return
    }

    setDestinationGpsBusy(true)
    setDestinationGpsMessage("Getting destination location...")

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setMoveDestinationLatitude(position.coords.latitude)
        setMoveDestinationLongitude(position.coords.longitude)
        setDestinationGpsMessage("Destination GPS location captured successfully.")
        setDestinationGpsBusy(false)
      },
      (error) => {
        console.error("MOVVAL destination GPS failed:", error)
        setDestinationGpsMessage(
          error.code === 1
            ? "Location permission denied. You can still enter the destination manually."
            : "Could not get destination location. Please enter the destination manually."
        )
        setDestinationGpsBusy(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000
      }
    )
  }

  const previewCustomerRoute = async () => {
    const pickupAddress = movePickup.trim()
    const destinationAddress = moveDestination.trim()

    if (pickupAddress.length < 3 || destinationAddress.length < 3) {
      setCustomerRoutePreviewError("Enter both pickup and destination addresses first.")
      return
    }

    const requestId = ++customerRoutePreviewRequest.current
    setCustomerRoutePreview(null)
    setCustomerRoutePreviewError("")
    setCustomerRoutePreviewBusy(true)

    try {
      if (!auth.currentUser) {
        throw new Error("Please sign in before previewing your route.")
      }

      const token = await auth.currentUser.getIdToken()
      const resolveResponse = await fetch(
        "https://movval-routing.brightdeltta.workers.dev/resolve",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            pickup:
              Number.isFinite(movePickupLatitude) && Number.isFinite(movePickupLongitude)
                ? { latitude: movePickupLatitude, longitude: movePickupLongitude }
                : pickupAddress,
            destination:
              Number.isFinite(moveDestinationLatitude) && Number.isFinite(moveDestinationLongitude)
                ? { latitude: moveDestinationLatitude, longitude: moveDestinationLongitude }
                : destinationAddress
          })
        }
      )

      const resolved = await resolveResponse.json()

      if (!resolveResponse.ok || !resolved.success) {
        throw new Error(resolved.error || "Could not locate both addresses.")
      }

      const pickupLatitude = Number(resolved.pickupLatitude)
      const pickupLongitude = Number(resolved.pickupLongitude)
      const destinationLatitude = Number(resolved.destinationLatitude)
      const destinationLongitude = Number(resolved.destinationLongitude)

      if (
        !Number.isFinite(pickupLatitude) ||
        !Number.isFinite(pickupLongitude) ||
        !Number.isFinite(destinationLatitude) ||
        !Number.isFinite(destinationLongitude) ||
        Math.abs(pickupLatitude) > 90 ||
        Math.abs(destinationLatitude) > 90 ||
        Math.abs(pickupLongitude) > 180 ||
        Math.abs(destinationLongitude) > 180
      ) {
        throw new Error("MOVVAL could not verify both locations. Please check the addresses.")
      }

      const routeResponse = await fetch(
        "https://movval-routing.brightdeltta.workers.dev/route",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            pickup: { latitude: pickupLatitude, longitude: pickupLongitude },
            destination: { latitude: destinationLatitude, longitude: destinationLongitude }
          })
        }
      )

      const route = await routeResponse.json()

      if (!routeResponse.ok || !route.success || !route.routeGeometry) {
        throw new Error(route.error || "Road route could not be calculated.")
      }

      if (requestId === customerRoutePreviewRequest.current) {
        setCustomerRoutePreview({
          ...route,
          pickupLatitude,
          pickupLongitude,
          destinationLatitude,
          destinationLongitude
        })
        setCustomerRoutePreviewExpanded(true)
      }
    } catch (error) {
      console.error("MOVVAL customer route preview failed:", error)
      if (requestId === customerRoutePreviewRequest.current) {
        setCustomerRoutePreviewError(
          error.message || "Route preview is temporarily unavailable."
        )
      }
    } finally {
      if (requestId === customerRoutePreviewRequest.current) {
        setCustomerRoutePreviewBusy(false)
      }
    }
  }

  const handleBusinessLinkSave = async (event) => {
    event.preventDefault()

    if (!currentUser) {
      setBusinessLinkMessage("Please sign in to manage your business delivery link.")
      return
    }

    if (businessPickupAddress.trim().length < 3) {
      setBusinessLinkMessage("Please enter a valid business pickup address.")
      return
    }

    setBusinessLinkBusy(true)
    setBusinessLinkMessage("")

    try {
      const businessQuery = query(
        collection(db, "publicBusinesses"),
        where("ownerUid", "==", currentUser.uid)
      )
      const businessSnapshot = await getDocs(businessQuery)

      const businessData = {
        ownerUid: currentUser.uid,
        businessName: customerBusinessName.trim(),
        businessCategory: customerBusinessCategory,
        pickupAddress: businessPickupAddress.trim()
      }

      let businessId

      if (!businessSnapshot.empty) {
        const existingBusiness = businessSnapshot.docs[0]
        businessId = existingBusiness.id

        await updateDoc(
          doc(db, "publicBusinesses", businessId),
          {
            businessName: businessData.businessName,
            businessCategory: businessData.businessCategory,
            pickupAddress: businessData.pickupAddress
          }
        )
      } else {
        const businessRef = doc(collection(db, "publicBusinesses"))
        businessId = businessRef.id

        await setDoc(businessRef, {
          ...businessData,
          createdAt: serverTimestamp()
        })
      }

      const deliveryUrl =
        `${window.location.origin}${window.location.pathname}?delivery=${businessId}`

      setBusinessDeliveryUrl(deliveryUrl)
      setBusinessLinkMessage("Your business delivery link is ready to share.")
    } catch (error) {
      console.error("MOVVAL business delivery link failed:", error)
      setBusinessLinkMessage(
        error.message || "Could not save your delivery link. Please try again."
      )
    } finally {
      setBusinessLinkBusy(false)
    }
  }

  const handleMoveSubmit = async (event) => {
    event.preventDefault()

    if (!currentUser) {
      setMoveMessage("Please sign in before posting a move.")
      return
    }

    if (movePickup.trim().length < 3 || moveDestination.trim().length < 3) {
      setMoveMessage("Please enter valid pickup and destination addresses.")
      return
    }

    setMoveBusy(true)
    setMoveMessage("")

    try {
      const hasPickupCoordinates =
        Number.isFinite(movePickupLatitude) &&
        Number.isFinite(movePickupLongitude)

      const hasDestinationCoordinates =
        Number.isFinite(moveDestinationLatitude) &&
        Number.isFinite(moveDestinationLongitude)

      const token = await auth.currentUser.getIdToken()

      const response = await fetch(
        "https://movval-routing.brightdeltta.workers.dev/resolve",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            pickup: hasPickupCoordinates
              ? {
                  latitude: movePickupLatitude,
                  longitude: movePickupLongitude
                }
              : movePickup.trim(),
            destination: hasDestinationCoordinates
              ? {
                  latitude: moveDestinationLatitude,
                  longitude: moveDestinationLongitude
                }
              : moveDestination.trim()
          })
        }
      )

      const resolved = await response.json()

      if (!response.ok || !resolved.success) {
        throw new Error(resolved.error || "Could not resolve both addresses.")
      }

      const pickupLatitude = Number(resolved.pickupLatitude)
      const pickupLongitude = Number(resolved.pickupLongitude)
      const destinationLatitude = Number(resolved.destinationLatitude)
      const destinationLongitude = Number(resolved.destinationLongitude)

      if (
        !Number.isFinite(pickupLatitude) ||
        !Number.isFinite(pickupLongitude) ||
        !Number.isFinite(destinationLatitude) ||
        !Number.isFinite(destinationLongitude) ||
        Math.abs(pickupLatitude) > 90 ||
        Math.abs(destinationLatitude) > 90 ||
        Math.abs(pickupLongitude) > 180 ||
        Math.abs(destinationLongitude) > 180
      ) {
        throw new Error("MOVVAL could not verify both locations. Please check the addresses.")
      }

      await updateDoc(doc(db, "users", currentUser.uid), {
        role: "CUSTOMER"
      })

      const newMoveRef = await addDoc(collection(db, "moves"), {
        customerId: currentUser.uid,
        ...(qrBusiness && {
          businessId: qrBusiness.id,
          businessName: qrBusiness.businessName
        }),
        pickup: movePickup.trim(),
        destination: moveDestination.trim(),
        goods: moveGoods.trim(),
        budget: moveBudget.trim() || "OPEN TO OFFERS",
        pickupLatitude,
        pickupLongitude,
        destinationLatitude,
        destinationLongitude,
        status: "OPEN_FOR_OFFERS",
        createdAt: serverTimestamp()
      })

      await loadCustomerWorkspace()
      setCustomerLiveAlert({ moveId: newMoveRef.id, phase: "LIVE" })
      setMoveOpen(false)
      setMovePickup("")
      setMovePickupLatitude(null)
      setMovePickupLongitude(null)
      setPickupGpsMessage("")
      setMoveDestinationLatitude(null)
      setMoveDestinationLongitude(null)
      setDestinationGpsMessage("")
      setMoveDestination("")
      setMoveGoods("")
      setMoveBudget("")

    } catch (error) {
      console.error("MOVVAL move request failed:", error)
      setMoveMessage(
        error.code === "permission-denied"
          ? "Firebase denied this request. Please check the existing moves permissions."
          : error.message || "Could not post your move. Check your connection and try again."
      )
    } finally {
      setMoveBusy(false)
    }
  }


  const loadTransporterWorkspace = async () => {
    if (!currentUser) {
      openAuth("login")
      return
    }

    setTransporterBusy(true)
    setTransporterMessage("")

    try {
    const profileRef = doc(db, "users", currentUser.uid)
    const profileSnap = await getDoc(profileRef)

    if (!profileSnap.exists()) {
      setTransporterMessage(
        "Your user profile is missing. Please sign out and register again, or contact support."
      )
      return
    }

    let profile = profileSnap.data()

    if (
      profile.role === "UNSELECTED" ||
      profile.role === "TRANSPORTER"
    ) {
      const name = (
        profile.name || currentUser.displayName || authName || ""
      ).trim()
      const phone = (profile.phone || authPhone || "").trim()

      if (!name || !phone) {
        setTransporterName(name)
        setTransporterPhone(phone)
        setTransporterMessage(
          "Please enter your name and phone number to activate your transporter workspace."
        )
        return
      }

      const profileUpdates = { name, phone }

      if (profile.role === "UNSELECTED") {
        profileUpdates.role = "TRANSPORTER"
      }

      await updateDoc(profileRef, profileUpdates)
      profile = { ...profile, ...profileUpdates }
    } else {
      setTransporterMessage("This account is not registered as a transporter.")
      return
    }

    const subscriptionInitialization = await initializeTransporterSubscription()
    const refreshedProfileSnap = await getDoc(profileRef)

    if (refreshedProfileSnap.exists()) {
      profile = refreshedProfileSnap.data()
    }

    setTransporterSubscription({
        status: profile.subscriptionStatus || "INITIALIZING",
        error: subscriptionInitialization?.error || "",
        plan: profile.subscriptionPlan || "",
        trialStartedAt: profile.trialStartedAt || null,
        trialEndsAt: profile.trialEndsAt || null,
        currentPeriodEndsAt: profile.currentPeriodEndsAt || null,
        graceEndsAt: profile.graceEndsAt || null
      })
      setTransporterName(profile.name || currentUser.displayName || "")
      setTransporterPhone(profile.phone || "")

      const privateProfileSnap = await getDoc(
        doc(db, "transporterPrivateProfiles", currentUser.uid)
      )
      const privateProfile = privateProfileSnap.exists()
        ? privateProfileSnap.data()
        : {}

      setTransporterOperatingLocation(privateProfile.operatingLocation || "")
      setTransporterVehicleType(privateProfile.vehicleType || "")
      setTransporterCarryingCapacity(privateProfile.carryingCapacity || "")
      setTransporterNationalId(privateProfile.nationalIdNumber || "")
      setTransporterDriversLicence(privateProfile.driversLicenceNumber || "")

      let availability = "AVAILABLE"
    const availabilityRef = doc(db, "transporterProfiles", currentUser.uid)
      let availabilitySnap = await getDoc(availabilityRef)

      if (!availabilitySnap.exists()) {
        await setDoc(availabilityRef, {
          uid: currentUser.uid,
          availability: "AVAILABLE",
          updatedAt: serverTimestamp()
        })
        availability = "AVAILABLE"
        setTransporterAvailability(availability)
      } else {
        availability = availabilitySnap.data().availability || "AVAILABLE"
        setTransporterAvailability(availability)
      }

      const jobsQuery = query(
        collection(db, "moves"),
        where("status", "==", "OPEN_FOR_OFFERS")
      )
      const offersQuery = query(
        collection(db, "offers"),
        where("transporterId", "==", currentUser.uid)
      )

      const [jobsSnap, offersSnap] = await Promise.all([
        getDocs(jobsQuery),
        getDocs(offersQuery)
      ])

      const ownOffers = offersSnap.docs.map(item => ({
        id: item.id,
        ...item.data()
      }))

      const offersWithBookingDetails = await Promise.all(
  ownOffers.map(async (offer) => {
    if (offer.status !== "ACCEPTED" || !offer.moveId) {
      return null
    }

    try {
      const moveSnap = await getDoc(doc(db, "moves", offer.moveId))

      if (!moveSnap.exists()) return null

      const bookedMove = moveSnap.data()

      if (
        bookedMove.transporterId !== currentUser.uid ||
        !["BOOKED", "PICKUP_CONFIRMED", "DELIVERY_AWAITING_CONFIRMATION"].includes(bookedMove.status)
      ) {
        return null
      }

      return {
        ...offer,
        customerName: bookedMove.customerName || "",
        customerPhone: bookedMove.customerPhone || "",
        bookingStatus: bookedMove.status
      }
    } catch (error) {
      console.error(
        "MOVVAL accepted booking details failed to load:",
        error
      )
      return null
    }
  })
)

const activeTransporterJobs = offersWithBookingDetails.filter(Boolean)

setTransporterOffers(
        activeTransporterJobs.sort((a, b) => {
          const priority = {
            PENDING: 1,
            ACCEPTED: 2,
            DECLINED: 3,
          }
          const statusDifference =
            (priority[a.status] || 4) - (priority[b.status] || 4)

          if (statusDifference !== 0) return statusDifference

          return (b.createdAt?.toMillis?.() || 0) -
            (a.createdAt?.toMillis?.() || 0)
        })
      )

      const offeredMoveIds = new Set(
        ownOffers
          .filter(item => item.status !== "WITHDRAWN")
          .map(item => item.moveId)
      )

      const transporterProfile = availabilitySnap.exists()
        ? availabilitySnap.data()
        : {}

      setTransporterLatitude(
        typeof transporterProfile.latitude === "number"
          ? transporterProfile.latitude
          : null
      )
      setTransporterLongitude(
        typeof transporterProfile.longitude === "number"
          ? transporterProfile.longitude
          : null
      )

      const transporterHasLocation =
        typeof transporterProfile.latitude === "number" &&
        typeof transporterProfile.longitude === "number"

      const getJobDistance = (job) => {
        if (
          !transporterHasLocation ||
          typeof job.pickupLatitude !== "number" ||
          typeof job.pickupLongitude !== "number"
        ) return Infinity

        const radians = value => value * Math.PI / 180
        const lat1 = radians(transporterProfile.latitude)
        const lat2 = radians(job.pickupLatitude)
        const latDifference = radians(job.pickupLatitude - transporterProfile.latitude)
        const lonDifference = radians(job.pickupLongitude - transporterProfile.longitude)

        const a =
          Math.sin(latDifference / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) *
          Math.sin(lonDifference / 2) ** 2

        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      }

      const availableJobs = (
jobsSnap.docs
          .map(item => ({ id: item.id, ...item.data() }))
          .filter(item => item.customerId !== currentUser.uid && item.createdAt?.toMillis?.() >= Date.now() - 7 * 24 * 60 * 60 * 1000)

      .map(item => ({
        ...item,
        distanceKm: getJobDistance(item)
      }))
      .sort((a, b) =>
        (b.createdAt?.toMillis?.() || 0) -
        (a.createdAt?.toMillis?.() || 0)
      )
      .map(item => ({
        ...item,
        alreadyOffered: offeredMoveIds.has(item.id)
      }))
      )
      setTransporterJobs(availability === "BUSY" ? [] : availableJobs)
    } catch (error) {
      console.error("MOVVAL transporter workspace failed:", error)
      setTransporterMessage(
        error.code === "permission-denied"
          ? "Firebase denied access. Check the existing moves and offers permissions."
          : "Could not load transport jobs. Check your connection and try again."
      )
    } finally {
      setTransporterBusy(false)
    }
  }

  const updateTransporterLocation = () => {
    if (!navigator.geolocation) {
      setTransporterGpsMessage("Location services are not supported by this browser.")
      return
    }

    setTransporterGpsBusy(true)
    setTransporterGpsMessage("Getting your current location...")

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const latitude = position.coords.latitude
          const longitude = position.coords.longitude

          await updateDoc(doc(db, "transporterProfiles", currentUser.uid), {
            latitude,
            longitude,
            updatedAt: serverTimestamp()
          })

          setTransporterLatitude(latitude)
          setTransporterLongitude(longitude)
          setTransporterGpsMessage("Your location has been updated successfully.")
        } catch (error) {
          console.error("MOVVAL transporter GPS save failed:", error)
          setTransporterGpsMessage("Could not save your location. Please try again.")
        } finally {
          setTransporterGpsBusy(false)
        }
      },
      (error) => {
        console.error("MOVVAL transporter GPS failed:", error)
        setTransporterGpsMessage(
          error.code === 1
            ? "Location permission denied. You can still use MOVVAL without GPS."
            : "Could not get your location. Please try again."
        )
        setTransporterGpsBusy(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000
      }
    )
  }

  const calculateRoadDistance = async (job) => {


    if (roadRoutes[job.id]?.routeGeometry || roadRouteBusy) return

    setRoadRouteBusy(job.id)

    try {
      const token = await auth.currentUser.getIdToken()

      const response = await fetch(
        "https://movval-routing.brightdeltta.workers.dev/route",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ pickup: { latitude: job.pickupLatitude, longitude: job.pickupLongitude }, destination: { latitude: job.destinationLatitude, longitude: job.destinationLongitude } })
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Road distance could not be calculated.")
      }

      setRoadRoutes(prev => ({
        ...prev,
        [job.id]: data
      }))
    } catch (error) {
      console.error("MOVVAL road routing failed:", error)
      setRoadRoutes(prev => ({
        ...prev,
        [job.id]: {
          error: error.message || "Road distance unavailable. Please try again."
        }
      }))
    } finally {
      setRoadRouteBusy("")
    }
  }

  const handleTransporterDeliveryComplete = async (offer) => {
    if (
      !currentUser ||
      !offer?.moveId ||
      offer.status !== "ACCEPTED" ||
      !["BOOKED", "PICKUP_CONFIRMED"].includes(offer.bookingStatus) ||
      transporterBusy
    ) return

    const confirmed = window.confirm(
      "Mark this delivery as completed and ask the customer to confirm receipt?"
    )
    if (!confirmed) return

    setTransporterBusy(true)
    setTransporterMessage("")

    try {
      await updateDoc(doc(db, "moves", offer.moveId), {
        status: "DELIVERY_AWAITING_CONFIRMATION"
      })
      await loadTransporterWorkspace()
      setTransporterMessage("Delivery marked complete. Waiting for customer confirmation.")
    } catch (error) {
      console.error("MOVVAL delivery completion failed:", error)
      setTransporterMessage("Could not update delivery status. Please try again.")
    } finally {
      setTransporterBusy(false)
    }
  }

  const handleTransporterOfferWithdraw = async (offer) => {
  if (!currentUser || !offer?.id || offer.status !== "PENDING") return

  const confirmed = window.confirm("Withdraw this offer? The customer will no longer see it as an active offer.")
  if (!confirmed) return

  setTransporterBusy(true)
  setTransporterMessage("")

  try {
    await updateDoc(doc(db, "offers", offer.id), {
      status: "WITHDRAWN"
    })

    await loadTransporterWorkspace()
    setTransporterMessage("Your offer has been withdrawn successfully.")
  } catch (error) {
    console.error("MOVVAL offer withdrawal failed:", error)
    setTransporterMessage("Could not withdraw your offer. Please try again.")
  } finally {
    setTransporterBusy(false)
  }
}

const handleTransporterAvailabilityChange = async (nextAvailability) => {
    if (!currentUser || transporterBusy) return

    setTransporterBusy(true)
    setTransporterMessage("")

    try {
      await updateDoc(doc(db, "transporterProfiles", currentUser.uid), {
        availability: nextAvailability,
        updatedAt: serverTimestamp()
      })

      setTransporterAvailability(nextAvailability)

      if (nextAvailability === "BUSY") {
        setTransporterJobs([])
      } else {
        await loadTransporterWorkspace()
      }

      setTransporterMessage(
        nextAvailability === "AVAILABLE"
          ? "You are now FREE – OPEN FOR JOBS."
          : "You are now BOOKED – ON A JOB."
      )
    } catch (error) {
      console.error("MOVVAL availability update failed:", error)
      setTransporterMessage(
        "Could not update your availability. Please try again."
      )
    } finally {
      setTransporterBusy(false)
    }
  }

  const handleTransporterProfileSave = async (event) => {
    event.preventDefault()

    if (!currentUser) {
      openAuth("login")
      return
    }

    if (!transporterPhone.trim()) {
      setTransporterMessage("Enter a phone number so customers can contact you.")
      return
    }

    setTransporterBusy(true)
    setTransporterMessage("")

    try {
      const name = transporterName.trim()
      const phone = transporterPhone.trim()

      if (!name) {
        setTransporterMessage("Please enter your transporter name.")
        return
      }

      if (!phone) {
        setTransporterMessage("Please enter your contact phone number.")
        return
      }

      await updateDoc(doc(db, "users", currentUser.uid), {
        name,
        phone,
        role: "TRANSPORTER"
      })

      await setDoc(doc(db, "transporterPrivateProfiles", currentUser.uid), {
        uid: currentUser.uid,
        operatingLocation: transporterOperatingLocation.trim(),
        vehicleType: transporterVehicleType,
        carryingCapacity: transporterCarryingCapacity.trim(),
        nationalIdNumber: transporterNationalId.trim(),
        driversLicenceNumber: transporterDriversLicence.trim(),
        updatedAt: serverTimestamp()
      }, { merge: true })

      setTransporterName(name)
      setTransporterPhone(phone)
      setTransporterMessage("Transporter profile saved successfully.")
    } catch (error) {
      console.error("MOVVAL transporter profile save failed:", error)
      setTransporterMessage(
        error.code === "permission-denied"
          ? "Firebase denied this profile update. Your existing profile and security rules were not changed."
          : "Could not save your profile. Please try again."
      )
    } finally {
      setTransporterBusy(false)
    }
  }

  const handleOfferSubmit = async (event) => {
    event.preventDefault()

    if (!currentUser || !offerMove) {
      setTransporterMessage("Sign in and select a customer job first.")
      return
    }

    if (!transporterPhone.trim()) {
      setTransporterMessage("Save your transporter phone number before submitting an offer.")
      return
    }

    if (!offerPrice.trim() || !offerPickupTime.trim()) {
      setTransporterMessage("Enter your price and proposed pickup time.")
      return
    }

    setOfferBusy(true)
    setTransporterMessage("")

    try {
      const subscriptionCheck = await initializeTransporterSubscription()

      if (subscriptionCheck?.error) {
        setTransporterMessage("Unable to verify your subscription. Please try again.")
        return
      }

      const profileSnap = await getDoc(doc(db, "users", currentUser.uid))

      if (!profileSnap.exists()) {
        throw new Error("PROFILE_MISSING")
      }

      const profile = profileSnap.data()
      const subscriptionStatus = (profile.subscriptionStatus || "").toUpperCase()

      if (subscriptionStatus === "RESTRICTED") {
        setTransporterMessage("Monthly subscription required to resume.")
        return
      }

      if (!["TRIAL", "ACTIVE", "GRACE_PERIOD"].includes(subscriptionStatus)) {
        setTransporterMessage("Your transporter trial is not ready. Please reopen the transporter workspace.")
        return
      }

      const savedPhone = (profile.phone || "").trim()
      const savedName = (profile.name || currentUser.displayName || "").trim()

      if (!savedPhone || savedPhone !== transporterPhone.trim()) {
        setTransporterMessage("Save your current phone number before submitting an offer.")
        return
      }

      if (!savedName) {
        setTransporterMessage("Your profile needs a name before you can submit an offer.")
        return
      }

      await addDoc(collection(db, "offers"), {
        moveId: offerMove.id,
        customerId: offerMove.customerId,
        transporterId: currentUser.uid,
        transporterName: savedName,
        transporterPhone: savedPhone,
        price: offerPrice.trim(),
        pickupTime: offerPickupTime.trim(),
        message: offerMessage.trim(),
        status: "PENDING",
        createdAt: serverTimestamp()
      })

      setOfferMove(null)
      setOfferPrice("")
      setOfferPickupTime("")
      setOfferMessage("")
      await loadTransporterWorkspace()
      setTransporterMessage("Your offer was submitted successfully.")
    } catch (error) {
      console.error("MOVVAL offer submission failed:", error)
      setTransporterMessage(
        error.message === "PROFILE_MISSING"
          ? "Your user profile is missing. Please contact support."
          : error.code === "permission-denied"
            ? "Firebase denied this offer. Check that the job is still open and your profile phone number is saved."
            : "Could not submit your offer. Please try again."
      )
    } finally {
      setOfferBusy(false)
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut(auth)
      showNotice('You have signed out successfully.')
    } catch {
      showNotice('Unable to sign out. Please try again.')
    }
  }

  const closeMenu = () => setMenuOpen(false)

  const showNotice = (message) => {
    setNotice(message)
    closeMenu()
  }

  const handleViewIncomingOffer = async () => {
    const offerId = incomingOfferAlert?.id
    if (!offerId) return

    setNotice("")
    setIncomingOfferAlert(null)
    setCustomerTab("offers")
    setHighlightedOfferId(offerId)
    setCustomerOpen(true)
    await loadCustomerWorkspace()
  }

  const initializeTransporterSubscription = async () => {
  const user = auth.currentUser
  if (!user) return null

  try {
    const token = await user.getIdToken()
    const response = await fetch(
      "https://movval-routing.brightdeltta.workers.dev/subscription/initialize",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({})
      }
    )
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || "Subscription initialisation failed.")
    return data
  } catch (error) {
    console.error("Transporter subscription initialisation:", error)
    setTransporterSubscription({
        status: "ERROR",
        error: error.message || "Unknown initialization error"
      })
      return { error: error.message || "Unknown initialization error" }
  }
}

const handleCreateSubscriptionPayment = async () => {
  const user = auth.currentUser
  if (!user || transporterPaymentBusy) return

  setTransporterMessage("")
  setTransporterPaymentBusy(true)

  try {
    const token = await user.getIdToken()
    const response = await fetch(
      "https://movval-routing.brightdeltta.workers.dev/subscription/create-payment",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({})
      }
    )
    const data = await response.json()
    if (!response.ok) {
      const details = data.responseKeys
        ? JSON.stringify({
            responseKeys: data.responseKeys,
            productKeys: data.productKeys,
            hasCheckoutUrl: data.hasCheckoutUrl,
            hasExternalPaymentLinkId: data.hasExternalPaymentLinkId
          })
        : ""
      throw new Error(`${data.error || "Unable to create subscription payment."} ${details}`)
    }
    if (!data.checkoutUrl) throw new Error("The payment provider did not return a checkout link.")

    window.location.assign(data.checkoutUrl)
  } catch (error) {
    console.error("Transporter subscription payment:", error)
    setTransporterMessage(error.message || "Unable to start payment. Please try again.")
  } finally {
    setTransporterPaymentBusy(false)
  }
}
const handleViewAcceptedOffer = async () => {
    const offerId = acceptedOfferAlert?.id
    if (!offerId) return

    setNotice("")
    setAcceptedOfferAlert(null)
    setTransporterTab("offers")
    setHighlightedAcceptedOfferId(offerId)
    setTransporterOpen(true)
    await initializeTransporterSubscription()
    await loadTransporterWorkspace()
  }

  useEffect(() => {
    if (!customerOpen || customerTab !== "offers" || customerBusy || !highlightedOfferId) return

    const timer = window.setTimeout(() => {
      document.getElementById(`customer-offer-${highlightedOfferId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      })
    }, 150)

    return () => window.clearTimeout(timer)
  }, [customerOpen, customerTab, customerBusy, highlightedOfferId, customerOffers, customerMoves])

  useEffect(() => {
    if (!transporterOpen || transporterTab !== "offers" || transporterBusy || !highlightedAcceptedOfferId) return

    const timer = window.setTimeout(() => {
      document.getElementById(`transporter-offer-${highlightedAcceptedOfferId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      })
    }, 150)

    return () => window.clearTimeout(timer)
  }, [transporterOpen, transporterTab, transporterBusy, highlightedAcceptedOfferId, transporterOffers])

  const selectPickupSuggestion = (suggestion) => {
    setMovePickup(suggestion.address)
    setMovePickupLatitude(suggestion.latitude)
    setMovePickupLongitude(suggestion.longitude)
    setPickupSuggestions([])
    setPickupGpsMessage("Pickup address selected successfully.")
  }

  const selectDestinationSuggestion = (suggestion) => {
    setMoveDestination(suggestion.address)
    setMoveDestinationLatitude(suggestion.latitude)
    setMoveDestinationLongitude(suggestion.longitude)
    setDestinationSuggestions([])
    setDestinationGpsMessage("Delivery destination selected successfully.")
  }

  const searchZimbabweAddresses = async (text) => {
    if (!auth.currentUser || text.trim().length < 3) return []

    const token = await auth.currentUser.getIdToken()
    const response = await fetch(
      "https://movval-routing.brightdeltta.workers.dev/geocode",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ text: text.trim() })
      }
    )

    const data = await response.json()

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Address search failed.")
    }

    return data.suggestions || []
  }

  useEffect(() => {
    if (!moveOpen || !currentUser || movePickup.trim().length < 3) {
      setPickupSuggestions([])
      setPickupSearchBusy(false)
      return
    }

    let cancelled = false

    const timer = window.setTimeout(async () => {
      setPickupSearchBusy(true)
      try {
        const suggestions = await searchZimbabweAddresses(movePickup)
        if (!cancelled) setPickupSuggestions(suggestions)
      } catch (error) {
        console.error("MOVVAL pickup address search failed:", error)
        if (!cancelled) setPickupSuggestions([])
      } finally {
        if (!cancelled) setPickupSearchBusy(false)
      }
    }, 400)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [moveOpen, currentUser, movePickup])

  useEffect(() => {
    if (!moveOpen || !currentUser || moveDestination.trim().length < 3) {
      setDestinationSuggestions([])
      setDestinationSearchBusy(false)
      return
    }

    let cancelled = false

    const timer = window.setTimeout(async () => {
      setDestinationSearchBusy(true)
      try {
        const suggestions = await searchZimbabweAddresses(moveDestination)
        if (!cancelled) setDestinationSuggestions(suggestions)
      } catch (error) {
        console.error("MOVVAL destination address search failed:", error)
        if (!cancelled) setDestinationSuggestions([])
      } finally {
        if (!cancelled) setDestinationSearchBusy(false)
      }
    }, 400)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [moveOpen, currentUser, moveDestination])

  const homepageRole =
    !authReady ? null :
    !currentUser ? role :
    pricingProfile?.role === 'TRANSPORTER' ? 'transporter' :
    pricingProfile?.role === 'CUSTOMER' ? 'customer' :
    null

  const audienceBenefits = homepageRole === 'customer'
    ? [
        { icon: 'users', title: 'Compare transporter offers', text: 'Review available offers and choose the transport option that suits your move.' },
        { icon: 'shield', title: 'Clear booking information', text: 'Keep your move details and delivery information organised in one place.' },
        { icon: 'clock', title: 'Manage your moves', text: 'Access your move requests and offers whenever you need them.' },
      ]
    : homepageRole === 'transporter'
    ? [
        { icon: 'users', title: 'Discover transport jobs', text: 'Explore customer requests and find opportunities that suit your transport services.' },
        { icon: 'shield', title: 'Manage your bookings', text: 'Keep accepted jobs and delivery information organised in your workspace.' },
        { icon: 'clock', title: 'Manage your offers', text: 'Keep track of the offers you submit and the opportunities you pursue.' },
      ]
    : []

  return (
    <div className="app-shell">
      <div className="announcement">
        <span className="announcement-dot" />
        A smarter way to move goods
        <span className="announcement-divider">/</span>
        Built for customers and transporters
      </div>

      <header className="site-header">
        <a className="brand" href="#home" aria-label="MOVVAL home" onClick={closeMenu}>
          <span className="brand-mark"><img src="/movval-icon.svg" alt="" /></span>
          <span className="brand-copy">
            <strong>MOVVAL<span>.</span></strong>
            <small>MOVE WITH CONFIDENCE</small>
          </span>
        </a>

        <button
          className="menu-toggle"
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} size={25} />
            <span className="menu-toggle-label">LOG IN / SIGN UP</span>
        </button>

        <nav className={`main-nav ${menuOpen ? 'nav-open' : ''}`}>
          <a href="#services" onClick={closeMenu}>How it works</a>
          <a href="#transporters" onClick={closeMenu}>For transporters</a>
          <a href="#plans" onClick={closeMenu}>Plans</a>
          <a href="#tracking" onClick={closeMenu}>Track delivery</a>
          {currentUser ? (
                <button className="nav-cta" onClick={handleSignOut}>
                  Sign out
                </button>
              ) : (
                <button className="nav-cta" onClick={() => openAuth('login')}>
                  Sign in <Icon name="arrow" size={16} />
                </button>
              )}
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-glow hero-glow-one" />
          <div className="hero-glow hero-glow-two" />

          <div className="hero-content">
            <div className="eyebrow">
              <span className="eyebrow-line" />
              YOUR GOODS. YOUR JOURNEY. YOUR CHOICE.
            </div>

            <h1>
              Move your goods.<br />
              <span>Move business</span><br />
              forward.
            </h1>

            <p className="hero-description">
              Connect with transporters, compare offers and organise
              deliveries through one smarter marketplace.
            </p>

            <div className="hero-actions">
              {(!currentUser || homepageRole === 'customer') && (
              <a
                className="button button-primary hero-customer-button"
                href="#get-started"
                onClick={() => setRole('customer')}
              >
                MOVE MY GOODS <Icon name="arrow" size={18} />
              </a>
              )}
              {(!currentUser || homepageRole === 'transporter') && (
              <a
                className="button button-secondary hero-transporter-button"
                href="#get-started"
                onClick={() => setRole('transporter')}
              >
                FIND TRANSPORT JOBS <Icon name="arrow" size={18} />
              </a>
              )}
            </div>

            <div className="hero-trust">
              <span className="trust-icon"><Icon name="shield" size={19} /></span>
              <span>Designed for transparent offers and more confident bookings.</span>
            </div>
          </div>

          <div className="hero-visual" aria-label="MOVVAL transport marketplace illustration">
            <div className="visual-label visual-label-top">
              <span className="live-dot" />
              THE SMARTER WAY TO MOVE
            </div>

            <div className="route-card">
              <div className="route-heading">
                <span>YOUR NEXT MOVE</span>
                <span className="route-badge">MOVVAL</span>
              </div>

              <div className="route-stops">
                <div className="route-stop">
                  <span className="stop-icon stop-start" />
                  <div>
                    <small>COLLECTION</small>
                    <strong>Your starting point</strong>
                  </div>
                </div>
                <div className="route-connector" />
                <div className="route-stop">
                  <span className="stop-icon stop-end"><Icon name="pin" size={15} /></span>
                  <div>
                    <small>DELIVERY</small>
                    <strong>Your destination</strong>
                  </div>
                </div>
              </div>

              <div className="route-footer">
                <div>
                  <span className="mini-icon"><Icon name="package" size={17} /></span>
                  <span>Goods to move</span>
                </div>
                <span className="route-arrow"><Icon name="arrow" size={20} /></span>
              </div>
            </div>

            <div className="floating-card floating-card-top">
              <span className="floating-icon green-icon"><Icon name="check" size={18} /></span>
              <span><strong>More choice</strong><small>Compare offers</small></span>
            </div>

            <div className="floating-card floating-card-bottom">
              <span className="floating-icon blue-icon"><Icon name="truck" size={19} /></span>
              <span><strong>One marketplace</strong><small>Customers & transporters</small></span>
            </div>

            <div className="visual-orbit orbit-one" />
            <div className="visual-orbit orbit-two" />
          </div>
        </section>

        <section className="vehicle-strip-section" aria-label="Transport options">
          <div className="vehicle-strip-inner">
            <div className="vehicle-strip-heading">
              <span>TRANSPORT OPTIONS</span>
              <strong>The right transport for your move.</strong>
            </div>
            <details className="homepage-expandable vehicle-expandable">
              <summary>VIEW TRANSPORT OPTIONS <span>+</span></summary>
              <div className="vehicle-categories">
              <div className="vehicle-category"><span aria-hidden="true">🏍️</span><strong>Motorcycles</strong></div>
              <div className="vehicle-category"><span aria-hidden="true">🚗</span><strong>Cars</strong></div>
              <div className="vehicle-category"><span aria-hidden="true">🛻</span><strong>Pickups</strong></div>
              <div className="vehicle-category"><span aria-hidden="true">🚐</span><strong>Vans</strong></div>
              <div className="vehicle-category"><span aria-hidden="true">🚚</span><strong>Small trucks</strong></div>
              <div className="vehicle-category"><span aria-hidden="true">🚛</span><strong>Large trucks</strong></div>
            </div>
            </details>
          </div>
        </section>



        <section className="global-logistics-section" aria-label="MOVVAL global logistics vision">
  <div className="global-logistics-inner">
    <img
      className="global-logistics-image"
      src="/movval-global-logistics.png"
      alt="MOVVAL's wider logistics vision, featuring road freight, sea cargo and air freight"
      loading="lazy"
    />
    <div className="global-logistics-caption">
      <span>OUR BIGGER VISION</span>
      <p>Connecting opportunities across road, sea and air logistics.</p>
      <small>Road freight is part of today's marketplace. Sea and air freight reflect MOVVAL's longer-term vision.</small>
    </div>
  </div>
</section>
<section className="services-section section-wrap" id="services">
          <div className="section-heading">
            <div>
              <div className="eyebrow eyebrow-dark">
                <span className="eyebrow-line" />
                THE MOVVAL MARKETPLACE
              </div>
              <h2>What brings you <span>here?</span></h2>
            </div>
            <p>
              Whether you're moving goods or looking for your next job, there's a place for you on MOVVAL.
            </p>
          </div>

          <details className="homepage-expandable marketplace-expandable">
            <summary>EXPLORE MARKETPLACE SERVICES <span>+</span></summary>
            <div className="service-grid">
            {services
              .filter((service) => homepageRole === 'customer'
                ? service.number !== '02'
                : service.number !== '01')
              .map((service) => (
              <article className="service-card" key={service.number}>
                <div className="service-card-top">
                  <span className="service-icon"><Icon name={service.icon} size={25} /></span>
                  <span className="service-number">{service.number}</span>
                </div>
                <h3>{service.title}</h3>
                <p>{service.text}</p>
                <a href={service.href} className="text-link">
                  {service.action} <Icon name="arrow" size={17} />
                </a>
              </article>
            ))}
          </div>
          </details>
        </section>

        <section className="audience-section" id="get-started">
          <div className="audience-inner">
            <div className="audience-copy">
              <div className="eyebrow">
                <span className="eyebrow-line" />
                LET'S GET MOVING
              </div>
              <h2>Start with what<br />you need to <span>do.</span></h2>
              <p>Choose your path. We'll help you find the right tools for your journey.</p>
            </div>

            <div className="audience-panel">
              {authReady && !currentUser && (
              <div className="role-switch" role="group" aria-label="Choose your role">
                <button
                  className={`role-customer-button ${role === 'customer' ? 'role-active' : ''}`}
                  onClick={() => setRole('customer')}
                >
                  I'm a customer
                </button>
                <button
                  className={`role-transporter-button ${role === 'transporter' ? 'role-active' : ''}`}
                  onClick={() => setRole('transporter')}
                >
                  I'm a transporter
                </button>
              </div>
              )}

              {homepageRole === 'customer' ? (
                <div className="role-content">
                  <span className="role-icon"><Icon name="package" size={27} /></span>
                  <h3>Let's move your goods.</h3>
                  <p>Describe your move and connect with transporters who can make an offer.</p>
                  {(!currentUser || customerAccountType !== "BUSINESS") && (
                    <button className="button button-primary full-button customer-action-button" onClick={() => { if (!currentUser) { openAuth("login") } else { setMoveMessage(""); setMoveOpen(true) } }}>
                      Post a move <Icon name="arrow" size={18} />
                    </button>
                  )}
                  {currentUser && (
                    <button
                      className="transporter-secondary-button full-button customer-action-button"
                      type="button"
                      onClick={() => {
                        setCustomerOpen(true)
                        loadCustomerWorkspace()
                      }}
                    >
                      {customerAccountType === "BUSINESS" ? "Business Dashboard" : "My Moves & Offers"}
                    </button>
                  )}
                </div>
              ) : homepageRole === 'transporter' ? (
                <div className="role-content">
                  <span className="role-icon"><Icon name="truck" size={27} /></span>
                  <h3>Let's grow your business.</h3>
                  <p>Explore customer requests, submit competitive offers and manage your bookings.</p>
                  <button className="button button-primary full-button transporter-action-button" onClick={() => {
                    if (!currentUser) {
                      openAuth("login")
                    } else {
                      setTransporterOpen(true)
                      loadTransporterWorkspace()
                    }
                  }}>
                    Open transporter workspace <Icon name="arrow" size={18} />
                  </button>
                </div>
              ) : (
                <div className="role-content">
                  <h3>Loading your MOVVAL account…</h3>
                  <p>Your account access will appear once your details are confirmed.</p>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="benefits-section section-wrap" id="tracking">
          <div className="section-heading">
            <div>
              <div className="eyebrow eyebrow-dark">
                <span className="eyebrow-line" />
                BUILT AROUND YOUR MOVE
              </div>
              <h2>Transport with more <span>confidence.</span></h2>
            </div>
          </div>

          <details className="homepage-expandable benefits-expandable">
            <summary>EXPLORE MOVVAL BENEFITS <span>+</span></summary>
            <div className="benefits-grid">
            {audienceBenefits.map((benefit) => (
              <article className="benefit" key={benefit.title}>
                <span className="benefit-icon"><Icon name={benefit.icon} size={24} /></span>
                <h3>{benefit.title}</h3>
                <p>{benefit.text}</p>
              </article>
            ))}
          </div>
          </details>
</section>

        <section className="plans-section plans-role-section" id="plans">
  <div className="section-wrap">
    <div className="plans-heading">
      <div className="eyebrow">
        <span className="eyebrow-line" />
        SIMPLE, TRANSPARENT ACCESS
      </div>
      <h2>The right access for <span>every move.</span></h2>
      <p>Explore the access and pricing that match the way you use MOVVAL.</p>
    </div>

    {authReady && !currentUser && (
      <div className="plans-role-switch" aria-label="Choose account type">
        <button
          type="button"
          className={pricingAudience === 'customer' ? 'active' : ''}
          onClick={() => setPricingAudience('customer')}
        >
          Customer
          <span>Always free</span>
        </button>
        <button
          type="button"
          className={pricingAudience === 'transporter' ? 'active' : ''}
          onClick={() => setPricingAudience('transporter')}
        >
          Transporter
          <span>30-day free trial</span>
        </button>
      </div>
    )}

    {currentUser && pricingProfile === undefined && (
      <div className="plans-role-message">Loading your account information…</div>
    )}

    {currentUser && pricingProfile && !['CUSTOMER', 'TRANSPORTER'].includes(pricingProfile.role) && (
      <div className="plans-role-message">
        <h3>Complete your account setup</h3>
        <p>Your MOVVAL access and pricing will appear here once your account role is confirmed.</p>
      </div>
    )}

    {((authReady && !currentUser) || pricingProfile?.role === 'CUSTOMER') &&
      ((authReady && !currentUser) ? pricingAudience === 'customer' : true) && (
      <div className="plans-role-grid plans-role-grid-single">
        <article className="plans-role-card">
          <div className="plans-role-topline">
            <span className="plans-role-kicker">CUSTOMER ACCESS</span>
            <span className="plans-role-status">ALWAYS FREE</span>
          </div>
          <h3>MOVVAL <span>Customer</span></h3>
          <p className="plans-role-description">
            Organise your moves and connect with transporters through one marketplace.
          </p>
          <div className="plans-role-price">
            <strong>$0</strong><span> / always</span>
          </div>
          <details className="plans-role-details">
            <summary>View free features <span>+</span></summary>
            <ul>
              <li><Icon name="check" size={17} /> Create a customer profile</li>
              <li><Icon name="check" size={17} /> Post move and delivery requests</li>
              <li><Icon name="check" size={17} /> Receive and compare transporter offers</li>
              <li><Icon name="check" size={17} /> Manage bookings and move requests</li>
            </ul>
          </details>
          <p className="plans-role-footnote">No customer subscription or monthly fee.</p>
        </article>
      </div>
    )}

    {((authReady && !currentUser) || pricingProfile?.role === 'TRANSPORTER') &&
      ((authReady && !currentUser) ? pricingAudience === 'transporter' : true) && (
      <details className="plans-role-details plans-subscriptions-details">
        <summary>View subscriptions <span>+</span></summary>
        <div className="plans-role-grid">
        <article className="plans-role-card plans-role-card-featured">
            <div className="plans-role-topline">
              <span className="plans-role-kicker">INDIVIDUAL TRANSPORTER</span>
              <span className="plans-role-status">30-DAY FREE TRIAL</span>
            </div>
            <h3>MOVVAL <span>Individual Transporter</span></h3>
            <p className="plans-role-description">
              Find delivery opportunities and manage your transporter activity.
            </p>
            <div className="plans-role-price">
              <strong>$9.99</strong><span> / month after trial</span>
            </div>
            <details className="plans-role-details">
              <summary>View included features <span>+</span></summary>
              <ul>
                <li><Icon name="check" size={17} /> Create a transporter profile</li>
                <li><Icon name="check" size={17} /> Discover customer move requests</li>
                <li><Icon name="check" size={17} /> Submit offers for available jobs</li>
                <li><Icon name="check" size={17} /> Manage bookings and availability</li>
              </ul>
            </details>
            <p className="plans-role-footnote">30-day free trial, followed by $9.99 per month.</p>
          </article>

        <article className="plans-role-card">
            <div className="plans-role-topline">
              <span className="plans-role-kicker">BUSINESS TRANSPORTER</span>
              <span className="plans-role-status">30-DAY FREE TRIAL</span>
            </div>
            <h3>MOVVAL <span>Business Transporter</span></h3>
            <p className="plans-role-description">
              Find delivery opportunities and manage your transporter activity.
            </p>
            <div className="plans-role-price">
              <strong>$19.99</strong><span> / month after trial</span>
            </div>
            <details className="plans-role-details">
              <summary>View included features <span>+</span></summary>
              <ul>
                <li><Icon name="check" size={17} /> Create a transporter profile</li>
                <li><Icon name="check" size={17} /> Discover customer move requests</li>
                <li><Icon name="check" size={17} /> Submit offers for available jobs</li>
                <li><Icon name="check" size={17} /> Manage bookings and availability</li>
              </ul>
            </details>
            <p className="plans-role-footnote">30-day free trial, followed by $19.99 per month.</p>
          </article>
      </div>
        </details>
    )}

    {(!currentUser || pricingProfile?.role === 'TRANSPORTER') &&
      (!currentUser ? pricingAudience === 'transporter' : true) && (
      <p className="plans-role-terms">
        After a trial or paid period expires, a three-day grace period applies.
        Subscription access is restricted after the grace period until payment is confirmed.
      </p>
    )}
  </div>
</section>

        <section className="final-cta section-wrap">
          <div className="cta-symbol"><Icon name="globe" size={29} /></div>
          <div>
            <h2>Your next move starts here.</h2>
            <p>Connect your goods, your transport and your next opportunity.</p>
          </div>
          <a className="button button-primary" href="#get-started">Get started <Icon name="arrow" size={18} /></a>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#home">
          <span className="brand-mark"><img src="/movval-icon.svg" alt="" /></span>
          <span className="brand-copy">
            <strong>MOVVAL<span>.</span></strong>
            <small>MOVE WITH CONFIDENCE</small>
          </span>
        </a>
        <p>Connecting customers and transporters.</p>
        <nav className="footer-legal" aria-label="Legal">
          <a href="/support.html">Help &amp; Support</a>
          <a href="/business-partnerships.html">Business Partnerships</a>
          <a href="/legal/customer-terms.html">Customer Terms of Service</a>
          <a href="/legal/transporter-agreement.html">Independent Transporter Agreement</a>
        </nav>
        <span className="footer-copy">© {new Date().getFullYear()} MOVVAL. All rights reserved.</span>
      </footer>


      {authOpen && (
        <div
          className="auth-backdrop"
          role="presentation"
          onClick={() => setAuthOpen(false)}
        >
          <form
            className="auth-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
            onSubmit={handleAuthSubmit}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="auth-close"
              aria-label="Close"
              onClick={() => setAuthOpen(false)}
            >
              <Icon name="close" size={22} />
            </button>

            <span className="auth-brand">MOVVAL<span>.</span></span>

            <h2 id="auth-title">
              {authMode === 'register' ? 'Create your account' : 'Welcome back'}
            </h2>

            <p className="auth-intro">
              {authMode === 'register'
                ? 'Join MOVVAL and move with confidence.'
                : 'Sign in to continue to MOVVAL.'}
            </p>

            {authMode === 'register' && (
              <>
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={authName}
                  onChange={(event) => setAuthName(event.target.value)}
                  placeholder="Your full name"
                  required
                />

                <label htmlFor="auth-phone">Phone number</label>
                <input
                  id="auth-phone"
                  type="tel"
                  autoComplete="tel"
                  value={authPhone}
                  onChange={(event) => setAuthPhone(event.target.value)}
                  placeholder="+263 7X XXX XXXX"
                  maxLength={30}
                  required
                />
                <label htmlFor="auth-account-type">Profile type</label>
                <select
                  id="auth-account-type"
                  value={accountType}
                  onChange={(event) => setAccountType(event.target.value)}
                >
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="BUSINESS">Business</option>
                </select>

                {accountType === "BUSINESS" && (
                  <>
                    <label htmlFor="auth-business-name">Business name</label>
                    <input
                      id="auth-business-name"
                      type="text"
                      value={businessName}
                      onChange={(event) => setBusinessName(event.target.value)}
                      placeholder="Your business name"
                      maxLength={100}
                      required
                    />

                    <label htmlFor="auth-business-category">Business category</label>
                    <select
                      id="auth-business-category"
                      value={businessCategory}
                      onChange={(event) => setBusinessCategory(event.target.value)}
                      required
                    >
                      <option value="">Select business category</option>
                      <option value="HARDWARE">Hardware</option>
                      <option value="FURNITURE">Furniture</option>
                      <option value="APPLIANCES">Appliances</option>
                      <option value="WHOLESALE">Wholesale</option>
                      <option value="RETAIL">Retail</option>
                      <option value="BUILDING_SUPPLIES">Building supplies</option>
                      <option value="AGRICULTURE">Agriculture and farming supplies</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </>
                )}

                <label htmlFor="auth-role">How will you use MOVVAL?</label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                >
                  <option value="customer">Customer — I need transport</option>
                  <option value="transporter">Transporter — I offer transport</option>
                </select>
              </>
            )}

            <label htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={authEmail}
              onChange={(event) => setAuthEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />

            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
              minLength={6}
              value={authPassword}
              onChange={(event) => setAuthPassword(event.target.value)}
              placeholder="At least 6 characters"
              required
            />

            {authMessage && (
              <p className="auth-message" role="status">
                {authMessage}
              </p>
            )}

            <button
              className="button button-primary full-button"
              type="submit"
              disabled={authBusy}
            >
              {authBusy
                ? 'Please wait...'
                : authMode === 'register'
                  ? 'Create account'
                  : 'Sign in'}
            </button>

            <p className="auth-switch">
              {authMode === 'register'
                ? 'Already have an account?'
                : 'New to MOVVAL?'}
              {' '}
              <button
                type="button"
                className="auth-link"
                onClick={() => {
                  setAuthMode(authMode === 'register' ? 'login' : 'register')
                  setAuthMessage('')
                }}
              >
                {authMode === 'register' ? 'Sign in' : 'Create account'}
              </button>
            </p>
          </form>
        </div>
      )}

      {moveOpen && (
        <div
          className="auth-backdrop move-request-backdrop"
          role="presentation"
          onClick={() => !moveBusy && setMoveOpen(false)}
        >
          <form
            className="auth-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="move-title"
            onSubmit={handleMoveSubmit}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="auth-close"
              aria-label="Close"
              disabled={moveBusy}
              onClick={() => setMoveOpen(false)}
            >
              <Icon name="close" size={22} />
            </button>

            <span className="auth-brand">MOVVAL<span>.</span></span>
            <h2 id="move-title">Post a move</h2>
            <p className="auth-intro">
              Describe your move and invite transporters to make offers.
            </p>

            <label htmlFor="move-pickup">Pickup location</label>
<small className="auth-field-hint">Where should goods be collected?</small>
            <input
              id="move-pickup"
              type="text"
              autoComplete="street-address"
              value={movePickup}
              onChange={(event) => {
                setMovePickup(event.target.value)
                customerRoutePreviewRequest.current += 1
                setCustomerRoutePreview(null)
                setCustomerRoutePreviewExpanded(false)
                setCustomerRoutePreviewError("")
                setCustomerRoutePreviewBusy(false)
                setPickupSuggestions([])
                if (movePickupLatitude !== null || movePickupLongitude !== null) {
                  setMovePickupLatitude(null)
                  setMovePickupLongitude(null)
                  setPickupGpsMessage("Pickup address changed. Capture its location again if needed.")
                }
              }}
              placeholder="Enter pickup location"
              maxLength={250}
              required
            />

            {(pickupSearchBusy || pickupSuggestions.length > 0) && (
              <div className="address-suggestions" role="listbox">
                {pickupSearchBusy && (
                  <p className="address-search-status">Searching Zimbabwe addresses...</p>
                )}
                {pickupSuggestions.map((suggestion, index) => (
                  <button
                    key={`${suggestion.latitude}-${suggestion.longitude}-${index}`}
                    type="button"
                    role="option"
                    aria-selected="false"
                    disabled={moveBusy}
                    onClick={() => selectPickupSuggestion(suggestion)}
                  >
                    {suggestion.address}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="transporter-secondary-button"
              disabled={pickupGpsBusy || moveBusy}
              onClick={capturePickupLocation}
            >
              {pickupGpsBusy ? "Getting location..." : "📍 Use my current location as pickup"}
            </button>
            {pickupGpsMessage && (
              <p className="transporter-help" role="status">{pickupGpsMessage}</p>
            )}


            <label htmlFor="move-destination">Destination</label>
<small className="auth-field-hint">Where should goods be delivered?</small>
            <input
              id="move-destination"
              type="text"
              value={moveDestination}
              onChange={(event) => {
                setMoveDestination(event.target.value)
                customerRoutePreviewRequest.current += 1
                setCustomerRoutePreview(null)
                setCustomerRoutePreviewExpanded(false)
                setCustomerRoutePreviewError("")
                setCustomerRoutePreviewBusy(false)
                setDestinationSuggestions([])
                if (moveDestinationLatitude !== null || moveDestinationLongitude !== null) {
                  setMoveDestinationLatitude(null)
                  setMoveDestinationLongitude(null)
                  setDestinationGpsMessage("Destination changed. Capture its location again if needed.")
                }
              }}
              placeholder="Enter delivery destination"
              maxLength={250}
              required
            />

            {(destinationSearchBusy || destinationSuggestions.length > 0) && (
              <div className="address-suggestions" role="listbox">
                {destinationSearchBusy && (
                  <p className="address-search-status">Searching Zimbabwe addresses...</p>
                )}
                {destinationSuggestions.map((suggestion, index) => (
                  <button
                    key={`${suggestion.latitude}-${suggestion.longitude}-${index}`}
                    type="button"
                    role="option"
                    aria-selected="false"
                    disabled={moveBusy}
                    onClick={() => selectDestinationSuggestion(suggestion)}
                  >
                    {suggestion.address}
                  </button>
                ))}
              </div>
            )}

            {destinationGpsMessage && (
              <p className="transporter-help" role="status">{destinationGpsMessage}</p>
            )}

            <section className="customer-route-preview">
              <button
                type="button"
                className="transporter-secondary-button"
                disabled={
                  customerRoutePreviewBusy ||
                  moveBusy ||
                  movePickup.trim().length < 3 ||
                  moveDestination.trim().length < 3
                }
                onClick={previewCustomerRoute}
              >
                {customerRoutePreviewBusy ? "Preparing route preview..." : "🗺️ Preview road route"}
              </button>

              {customerRoutePreviewError && (
                <p className="transporter-help" role="status">
                  {customerRoutePreviewError}
                </p>
              )}

              {customerRoutePreview && (
              <div className="customer-route-preview-result">
                <h3>Your journey preview</h3>
                <div className="customer-route-preview-stats">
                  <span>📍 {Number(customerRoutePreview.distanceKm).toFixed(1)} km</span>
                  <span>⏱️ {customerRoutePreview.durationMinutes} min estimated</span>
                </div>
                <button
                  type="button"
                  className="transporter-secondary-button"
                  onClick={() => setCustomerRoutePreviewExpanded((expanded) => !expanded)}
                  aria-expanded={customerRoutePreviewExpanded}
                >
                  {customerRoutePreviewExpanded ? "Hide map" : "Show map"}
                </button>
                {customerRoutePreviewExpanded && (
                  <>
                    <RouteMap
                      routeGeometry={customerRoutePreview.routeGeometry}
                      pickupLatitude={customerRoutePreview.pickupLatitude}
                      pickupLongitude={customerRoutePreview.pickupLongitude}
                      destinationLatitude={customerRoutePreview.destinationLatitude}
                      destinationLongitude={customerRoutePreview.destinationLongitude}
                      showStreetZoom={true}
                    />
                    <p className="transporter-help">
                      This is an estimated road route. Actual travel distance and time may vary.
                    </p>
                  </>
                )}
              </div>
            )}
</section>

            <label htmlFor="move-goods">Goods description</label>
            <textarea
              id="move-goods"
              value={moveGoods}
              onChange={(event) => setMoveGoods(event.target.value)}
              placeholder="Describe the items you need transported"
              maxLength={2000}
              rows={3}
              required
            />

            <label htmlFor="move-budget">Budget (optional)</label>
            <input
              id="move-budget"
              type="text"
              inputMode="decimal"
              value={moveBudget}
              onChange={(event) => setMoveBudget(event.target.value)}
              placeholder="Leave blank for open offers"
              maxLength={100}
            />

            {moveMessage && (
              <p className="auth-message" role="status">{moveMessage}</p>
            )}

            <button
              className="button button-primary full-button"
              type="submit"
              disabled={moveBusy}
            >
              {moveBusy ? "Posting move..." : "Submit move request"}
            </button>
          </form>
        </div>
      )}


      {customerOpen && (
        <div
          className={`auth-backdrop ${customerAccountType === "BUSINESS" ? "business-dashboard-backdrop" : ""}`}
          role="presentation"
          onClick={() => setCustomerOpen(false)}
        >
          <div
            className={`auth-dialog transporter-dialog ${customerAccountType === "BUSINESS" ? "business-dashboard-dialog" : ""}`}
            id="customer-workspace"
            role="dialog"
            aria-modal="true"
            aria-label="My Moves and Offers"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="auth-close"
              type="button"
              aria-label="Close customer workspace"
              onClick={() => setCustomerOpen(false)}
            >
              <Icon name="close" size={20} />
            </button>

            <span className="auth-brand">MOV<span>VAL</span></span>
            <h2>
              {customerAccountType === "BUSINESS"
                ? customerBusinessName || "Business Profile"
                : "My Moves & Offers"}
            </h2>
            <p className="auth-intro">
              {customerAccountType === "BUSINESS"
                ? `${customerBusinessCategory.replaceAll("_", " ")} · Business Deliveries`
                : "Track your move requests and compare offers from transporters."}
            </p>

            {customerAccountType === "BUSINESS" && (
              <section className="business-dashboard-overview">
                <div className="business-dashboard-welcome">
                  <div>
                    <span className="business-dashboard-label">BUSINESS WORKSPACE</span>
                    <h3>Manage your deliveries</h3>
                    <p>Coordinate stock collections and customer deliveries through MOVVAL.</p>
                  </div>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => {
                      setMoveMessage("")
                      setMoveOpen(true)
                    }}
                  >
                    Create transport request
                  </button>
                </div>
                <div className="business-dashboard-stats">
                  <div className="business-dashboard-stat">
                    <span>MY DELIVERIES</span>
                    <strong>{customerMoves.length}</strong>
                  </div>
                  <div className="business-dashboard-stat">
                    <span>TRANSPORTER OFFERS</span>
                    <strong>{customerOffers.length}</strong>
                  </div>
                  <div className="business-dashboard-stat">
                    <span>ACCEPTED DELIVERIES</span>
                    <strong>{customerMoves.filter(move => ["BOOKED", "PICKUP_CONFIRMED"].includes(move.status)).length}</strong>
                  </div>
                </div>
              </section>
            )}


{customerAccountType === "BUSINESS" && (
            <section className="business-delivery-link">
              <h3>Business Delivery Link</h3>
              <p>Share this link with customers so they can request delivery directly from your business.</p>
              <form onSubmit={handleBusinessLinkSave}>
                <label htmlFor="business-pickup-address">Business pickup address</label>
                <input
                  id="business-pickup-address"
                  type="text"
                  value={businessPickupAddress}
                  onChange={(event) => setBusinessPickupAddress(event.target.value)}
                  placeholder="Enter your business address"
                  required
                />
                <button
                  className="button button-primary"
                  type="submit"
                  disabled={businessLinkBusy}
                >
                  {businessLinkBusy ? "Saving..." : "Save & Generate Delivery Link"}
                </button>
              </form>
              {businessDeliveryUrl && (
                <div className="business-delivery-link-result">
                  <label>Your customer delivery link</label>
                  <a href={businessDeliveryUrl} target="_blank" rel="noreferrer">
                    {businessDeliveryUrl}
                  </a>
                  <div className="business-delivery-qr">
                    <QRCodeSVG value={businessDeliveryUrl} size={220} level="H" />
                    <p>Scan to request delivery from this business</p>
                  </div>
                </div>
              )}
              {businessLinkMessage && (
                <p role="status">{businessLinkMessage}</p>
              )}
            </section>
            )}

            {customerAccountType === "BUSINESS" && (
              <section className="business-shop-discovery">
                <div>
                  <span className="business-dashboard-label">EXPLORE THE MOVVAL ECOSYSTEM</span>
                  <h3>Discover MOVVAL Shop</h3>
                  <p>Showcase your products, publish prices and reach more customers through MOVVAL Shop.</p>
                </div>
                <a href="https://movval-shop.pages.dev" target="_blank" rel="noreferrer">
                  Explore MOVVAL Shop →
                </a>
              </section>
            )}

            <div className="transporter-tabs customer-tabs">
              <button
                type="button"
                onClick={loadCustomerWorkspace}
                disabled={customerBusy}
              >
                {customerBusy ? "Refreshing..." : "Refresh"}
              </button>
              <button
                type="button"
                className={customerTab === "moves" ? "active" : ""}
                onClick={() => setCustomerTab("moves")}
              >
                {customerAccountType === "BUSINESS" ? "MY DELIVERIES" : "MY MOVES"} ({customerMoves.length})
              </button>
              <button
                type="button"
                className={customerTab === "offers" ? "active" : ""}
                onClick={() => setCustomerTab("offers")}
              >
                OFFERS FROM TRANSPORTERS ({customerOffers.filter(offer => offer.status === "PENDING").length})
              </button>
              <button
                type="button"
                className={customerTab === "accepted" ? "active" : ""}
                onClick={() => setCustomerTab("accepted")}
              >
                {customerAccountType === "BUSINESS" ? "ACCEPTED DELIVERIES" : "ACCEPTED OFFERS"} ({customerOffers.filter(offer => offer.status === "ACCEPTED").length})
              </button>
            </div>

            <form
              className="transporter-panel"
              onSubmit={handleCustomerPhoneSave}
            >
              <h3>Your contact details</h3>
              <p>
                Save your phone number here so you can accept transporter
                offers without leaving your workspace.
              </p>
              <label htmlFor="customer-phone">Phone number</label>
              <input
                id="customer-phone"
                type="tel"
                autoComplete="tel"
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
                placeholder="+263 7X XXX XXXX"
                maxLength={30}
                required
              />
              <button
                className="button button-primary full-button"
                type="submit"
                disabled={customerPhoneBusy}
              >
                {customerPhoneBusy ? "Saving..." : "Save phone number"}
              </button>
            </form>

            {customerMessage && (
              <div className="auth-message" role="status">
                {customerMessage}
              </div>
            )}

            {customerBusy && (
              <p role="status">
                {customerAccountType === "BUSINESS"
                  ? "Loading your deliveries and offers..."
                  : "Loading your moves and offers..."}
              </p>
            )}

            {!customerBusy && customerTab === "moves" && customerMoves.length === 0 && (
              <section className="transporter-panel">
                <h3>{customerAccountType === "BUSINESS" ? "No deliveries yet" : "No moves yet"}</h3>
                <p>
                  {customerAccountType === "BUSINESS"
                    ? "Your delivery requests will appear here after you post them."
                    : "Your move requests will appear here after you post them."}
                </p>
              </section>
            )}

            {!customerBusy && customerTab === "moves" && customerMoves.map((move) => {
              const moveOffers = customerOffers.filter(
                offer => offer.moveId === move.id
              )
              const moveStatus = move.status || "OPEN_FOR_OFFERS"

  const moveStatusClass = moveStatus.toLowerCase().replaceAll("_", "-")
              const moveStatusLabel =
                moveStatus === "OPEN_FOR_OFFERS"
                  ? "WAITING FOR OFFERS"
                  : moveStatus === "BOOKED"
                    ? "FULLY BOOKED"
                    : moveStatus === "DELIVERY_AWAITING_CONFIRMATION"
                  ? "AWAITING YOUR CONFIRMATION"
                  : moveStatus === "DELIVERED"
                    ? "DELIVERED – CONFIRMED"
                    : moveStatus.replaceAll("_", " ")

              return (
                <section className="transporter-panel customer-move-card" key={move.id}>
                  <h3 className="customer-move-route">
                    {move.pickup || "Pickup"} → {move.destination || "Destination"}
                  </h3>
                  <p><strong>Goods:</strong> {move.goods || "Not specified"}</p>
                  <p><strong>Budget:</strong> {move.budget || "Open to offers"}</p>
<p><strong>Posted:</strong> {formatMovvalTime(move.createdAt)}</p>
                  <div className="customer-move-status">
                    <span>{customerAccountType === "BUSINESS" ? "DELIVERY STATUS" : "MOVE STATUS"}</span>
                    <strong className={`move-status-badge status-${moveStatusClass}`}>
                      {moveStatusLabel}
                    </strong>
                  </div>
                  <p><strong>Offers received:</strong> {moveOffers.length}</p>


                                  </section>
              )
            })}

            {!customerBusy &&
              (customerTab === "offers" || customerTab === "accepted") &&
              customerOffers.filter(offer =>
                customerTab === "accepted" ? offer.status === "ACCEPTED" : offer.status === "PENDING"
              ).length === 0 && (
                <section className="transporter-panel">
                  <h3>
                    {customerTab === "accepted"
                      ? (customerAccountType === "BUSINESS"
                        ? "No accepted deliveries yet"
                        : "No accepted offers yet")
                      : "No offers received yet"}
                  </h3>
                  <p>
                    {customerTab === "accepted"
                      ? (customerAccountType === "BUSINESS"
                        ? "Accepted deliveries will appear here."
                        : "Offers you accept will appear here.")
                      : "Transporter offers will appear here when received."}
                  </p>
                </section>
              )}

            {!customerBusy &&
              (customerTab === "offers" || customerTab === "accepted") &&
              customerOffers
                .filter(offer =>
                  customerTab === "accepted" ? offer.status === "ACCEPTED" : offer.status === "PENDING"
                )
                .map((offer) => {
                  const move = customerMoves.find(item => item.id === offer.moveId)
                  if (!move) return null

                  return (
                    <article
                      className={`transporter-panel customer-offer-card offer-${(offer.status || "PENDING").toLowerCase().replaceAll("_", "-")} ${highlightedOfferId === offer.id ? "incoming-new" : ""}`}
                      id={`customer-offer-${offer.id}`}
                            key={offer.id}
                    >
                      {highlightedOfferId === offer.id && (
                              <span className="incoming-new-badge">🟢 INCOMING NEW</span>
                            )}
                            <h4>{offer.transporterName || "Transporter"}</h4>
<p><strong>Received:</strong> {formatMovvalTime(offer.createdAt)}</p>

                      <p>
                        <strong>Request:</strong>{" "}
                        {move.pickup || "Pickup"} → {move.destination || "Destination"}
                      </p>
                      <p><strong>Goods:</strong> {move.goods || "Not specified"}</p>
                      <p><strong>Price:</strong> {offer.price || "Not provided"}</p>
                      <p><strong>Phone:</strong> {offer.transporterPhone || "Not provided"}</p>

                      {offer.transporterPhone && (
                        <a
                          className="button button-primary"
                          href={`tel:${offer.transporterPhone.replace(/[^\d+]/g, "")}`}
                          aria-label={`Call transporter ${offer.transporterName || ""}`}
                        >
                          📞 Call Transporter
                        </a>
                      )}

                      <p>
                        <strong>Proposed pickup:</strong>{" "}
                        {offer.pickupTime || "Not specified"}
                      </p>

                      <div className="customer-offer-status">
                        <span>BOOKING STATUS</span>
                        <strong>
                          {move.status === "DELIVERED"
                              ? "DELIVERED – CONFIRMED"
                              : move.status === "DELIVERY_AWAITING_CONFIRMATION"
                                ? "AWAITING CUSTOMER CONFIRMATION"
                                : offer.status === "ACCEPTED"
                                  ? "FULLY BOOKED"
                                  : (offer.status || "PENDING").replaceAll("_", " ")}
                        </strong>
                      </div>

                      {offer.status === "ACCEPTED" && move.status === "DELIVERY_AWAITING_CONFIRMATION" && (
  <button
    className="button button-primary full-button"
    type="button"
    disabled={Boolean(customerActionBusy) || customerBusy}
    onClick={() => handleCustomerDeliveryConfirmation(move)}
  >
    {customerActionBusy === `delivery:${move.id}` ? "Confirming..." : "YES, GOODS RECEIVED"}
  </button>
)}

{offer.status === "ACCEPTED" &&
                        ["BOOKED", "PICKUP_CONFIRMED"].includes(move.status) && (
                          <div className="customer-offer-live-map">
                            <button
                              className="button button-primary full-button"
                              type="button"
                              onClick={() =>
                                setCustomerOfferMapOpen((previous) => ({
                                  ...previous,
                                  [offer.id]: !previous[offer.id]
                                }))
                              }
                            >
                              {customerOfferMapOpen[offer.id]
                                ? "HIDE TRANSPORTER LIVE MAP"
                                : "VIEW TRANSPORTER LIVE MAP"}
                            </button>

                            {customerOfferMapOpen[offer.id] && (
                              <div className="customer-live-tracking">
                                <h4>LIVE DELIVERY TRACKING</h4>

                                {customerTrackingRoutes[move.id] ? (
                                  <RouteMap
                                    routeGeometry={customerTrackingRoutes[move.id]}
                                    pickupLatitude={customerTrackingCoordinates[move.id]?.pickupLatitude ?? Number(move.pickupLatitude)}
                                    pickupLongitude={customerTrackingCoordinates[move.id]?.pickupLongitude ?? Number(move.pickupLongitude)}
                                    destinationLatitude={customerTrackingCoordinates[move.id]?.destinationLatitude ?? Number(move.destinationLatitude)}
                                    destinationLongitude={customerTrackingCoordinates[move.id]?.destinationLongitude ?? Number(move.destinationLongitude)}
                                    liveTransporterLatitude={customerTracking[move.id]?.latitude ?? null}
                                    liveTransporterLongitude={customerTracking[move.id]?.longitude ?? null}
                                    showStreetZoom={true}
                                  />
                                ) : (
                                  <>
                                    <p>{customerTrackingRouteErrors[move.id] ? `Route error: ${customerTrackingRouteErrors[move.id]}` : "Loading your delivery route..."}</p>
                                    <p style={{ fontSize: "12px", overflowWrap: "anywhere" }}>
                                      Route diagnostic: {JSON.stringify({
                                        pickupLatitude: move.pickupLatitude ?? null,
                                        pickupLongitude: move.pickupLongitude ?? null,
                                        destinationLatitude: move.destinationLatitude ?? null,
                                        destinationLongitude: move.destinationLongitude ?? null
                                      })}
                                    </p>
                                  </>
                                )}

                                {customerTracking[move.id] ? (
                                  <p>
                                    <strong>Last GPS update:</strong>{" "}
                                    {formatMovvalTime(customerTracking[move.id].updatedAt)}
                                  </p>
                                ) : (
                                  <p>Waiting for the transporter's first GPS update...</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                      {offer.message && (
                        <p><strong>Message:</strong> {offer.message}</p>
                      )}

                      <OfferChat
                        offer={offer}
                        currentUser={currentUser}
                        otherName={offer.transporterName || "Transporter"}
                      />

                      {move.status === "OPEN_FOR_OFFERS" &&
                        offer.status === "PENDING" && (
                          <div className="customer-offer-actions">
                            <button
                              className="button button-primary"
                              type="button"
                              disabled={Boolean(customerActionBusy) || customerBusy}
                              onClick={() => handleCustomerOfferDecision(move, offer, "ACCEPTED")}
                            >
                              {customerActionBusy === `${move.id}:${offer.id}`
                                ? "Processing..."
                                : "Accept offer"}
                            </button>

                            <button
                              className="transporter-secondary-button"
                              type="button"
                              disabled={Boolean(customerActionBusy) || customerBusy}
                              onClick={() => handleCustomerOfferDecision(move, offer, "DECLINED")}
                            >
                              Decline
                            </button>
                          </div>
                        )}
                    </article>
                  )
                })}

            <button
              className="button button-primary full-button"
              type="button"
              onClick={() => setCustomerOpen(false)}
            >
              Close workspace
            </button>
          </div>
        </div>
      )}

      {transporterOpen && createPortal((
        <div className="auth-backdrop transporter-backdrop" role="presentation" onClick={() => setTransporterOpen(false)}>
          <div className="auth-dialog transporter-dialog" role="dialog" aria-modal="true" aria-label="Transporter workspace" onClick={(event) => event.stopPropagation()}>
            <button className="auth-close" type="button" aria-label="Close transporter workspace" onClick={() => setTransporterOpen(false)}>
              <Icon name="close" size={20} />
            </button>

            <span className="auth-brand">MOV<span>VAL</span></span>
            <h2>Transporter workspace</h2>
            <p className="auth-intro">Find open customer jobs, submit offers and track your responses.</p>

            <div className="transporter-subscription" style={{ padding: "14px", margin: "14px 0", border: "1px solid #dce5e1", borderRadius: "12px", background: "#f5f9f7" }}>
              <strong>Subscription</strong>
              <p>Status: <strong>{transporterSubscription?.status || "LOADING"}</strong></p>
              {transporterSubscription?.error && <p style={{ color: "#b42318" }}>Initialization error: {transporterSubscription.error}</p>}
              <p>Plan: {transporterSubscription?.plan === "BUSINESS_TRANSPORTER" ? "Business transporter – $19.99/month" : "Individual transporter – $9.99/month"}</p>
              <p>Free trial ends: {transporterSubscription?.trialEndsAt ? (transporterSubscription.trialEndsAt.toDate ? transporterSubscription.trialEndsAt.toDate() : new Date(transporterSubscription.trialEndsAt)).toLocaleDateString() : "Pending"}</p>
      <button type="button" onClick={handleCreateSubscriptionPayment} disabled={transporterPaymentBusy || !transporterSubscription || transporterSubscription.status === "LOADING" || transporterSubscription.status === "ERROR"}>{transporterPaymentBusy ? "Connecting to Linkwa..." : "Pay / Renew Subscription"}</button>
            </div>

            <div className="transporter-tabs">
              <button type="button" className={transporterTab === "jobs" ? "active" : ""} onClick={() => { setTransporterTab("jobs"); loadTransporterWorkspace(); }} disabled={transporterBusy}>Available Jobs</button>
              <button type="button" className={transporterTab === "profile" ? "active" : ""} onClick={() => setTransporterTab("profile")}>My Profile</button>
              <button type="button" className={transporterTab === "offers" ? "active" : ""} onClick={() => setTransporterTab("offers")}>My Jobs ({transporterOffers.length})</button>
            </div>

            {transporterMessage && (
              <div className="auth-message" role="status">{transporterMessage}</div>
            )}

{transporterTab === "jobs" && !transporterPhone.trim() && (
              <div className="transporter-phone-alert" role="alert">
                <strong>📱 ACTION REQUIRED – SAVE YOUR CONTACT NUMBER</strong>
                <p>Customers need your phone number to contact you when they accept your offer. Save it before responding to jobs.</p>
                <button
                  type="button"
                  className="button button-primary full-button"
                  onClick={() => setTransporterTab("profile")}
                >
                  SAVE MY PHONE NUMBER
                </button>
              </div>
            )}

            {transporterTab === "profile" && (
            <section className="transporter-panel">
              <h3>Transporter availability</h3>
              <p className="transporter-help">Choose whether you can receive new MOVVAL job opportunities.</p>
              <div className="transporter-contact-actions transporter-availability-actions">
                <button
                  type="button"
                  className={`transporter-secondary-button ${transporterAvailability !== "BUSY" ? "active" : ""}`}
                  aria-pressed={transporterAvailability !== "BUSY"}
                  disabled={transporterBusy}
                  onClick={() => handleTransporterAvailabilityChange("AVAILABLE")}
                >
                  🟢 FREE – OPEN FOR JOBS
                </button>
                <button
                  type="button"
                  className={`transporter-secondary-button ${transporterAvailability === "BUSY" ? "active" : ""}`}
                  aria-pressed={transporterAvailability === "BUSY"}
                  disabled={transporterBusy}
                  onClick={() => handleTransporterAvailabilityChange("BUSY")}
                >
                  🔴 BOOKED – ON A JOB
                </button>
              </div>
              <p className="transporter-help">
                Current status: {transporterAvailability === "BUSY"
                  ? "🔴 BOOKED – ON A JOB"
                  : "🟢 FREE – OPEN FOR JOBS"}
              </p>
              <h3>Transporter location</h3>
              <p className="transporter-help">
                Update your location to help MOVVAL find nearby customer jobs. Location sharing is optional.
              </p>
              <button
                type="button"
                className="transporter-secondary-button"
                disabled={transporterGpsBusy || transporterBusy}
                onClick={updateTransporterLocation}
              >
                {transporterGpsBusy ? "Updating location..." : "📍 UPDATE MY LOCATION"}
              </button>
              {transporterGpsMessage && (
                <p className="transporter-help" role="status">{transporterGpsMessage}</p>
              )}

              <h3>Transporter profile</h3>
              <p className="transporter-help">Enter your name or business name and the phone number customers can use to contact you. Save your profile before making offers.</p>
              <form id="transporter-profile" onSubmit={handleTransporterProfileSave}>
                <label htmlFor="transporter-name">Name</label>
                <input id="transporter-name" value={transporterName} onChange={(event) => setTransporterName(event.target.value)} placeholder="Enter your full name or business name" autoComplete="name" required />
                <label htmlFor="transporter-phone">Contact phone number</label>
                <input id="transporter-phone" type="tel" autoComplete="tel" value={transporterPhone} onChange={(event) => setTransporterPhone(event.target.value)} placeholder="+263..." required />

                <label htmlFor="transporter-location">Operating City/Town/location</label>
                <input id="transporter-location" value={transporterOperatingLocation} onChange={(event) => setTransporterOperatingLocation(event.target.value)} placeholder="e.g. Harare, Bulawayo" />

                <label htmlFor="transporter-vehicle">Vehicle type</label>
                <select id="transporter-vehicle" value={transporterVehicleType} onChange={(event) => setTransporterVehicleType(event.target.value)}>
                  <option value="">Select vehicle type (optional)</option>
                  <option value="Pickup">Pickup</option>
                  <option value="Small truck">Small truck</option>
                  <option value="Medium truck">Medium truck</option>
                  <option value="Heavy truck">Heavy truck</option>
                  <option value="Tractor / Trailer">Tractor / Trailer</option>
                  <option value="Other">Other</option>
                </select>

                <label htmlFor="transporter-capacity">Carrying capacity</label>
                <input id="transporter-capacity" value={transporterCarryingCapacity} onChange={(event) => setTransporterCarryingCapacity(event.target.value)} placeholder="e.g. 1 tonne, 5 tonnes" />

                <label htmlFor="transporter-national-id">National ID number (private)</label>
                <input id="transporter-national-id" value={transporterNationalId} onChange={(event) => setTransporterNationalId(event.target.value)} placeholder="Enter National ID number" autoComplete="off" />

                <label htmlFor="transporter-licence">Driver's licence number (private)</label>
                <input id="transporter-licence" value={transporterDriversLicence} onChange={(event) => setTransporterDriversLicence(event.target.value)} placeholder="Enter driver's licence number" autoComplete="off" />

                <button className="button button-primary full-button" type="submit" disabled={transporterBusy}>
                  {transporterBusy ? "Please wait..." : "Save transporter profile"}
                </button>
              </form>
            </section>
            )}

{transporterTab === "jobs" && (
            <section className="transporter-panel">
              <h3>Available jobs ({transporterJobs.length})</h3>
              {transporterBusy && <p className="transporter-help">Loading marketplace jobs...</p>}
              {!transporterBusy && transporterJobs.length === 0 && (
                <p className="transporter-help">No open customer jobs are available right now. Refresh to check again.</p>
              )}
              <div className="transporter-job-list">
                {transporterJobs.map((job) => (
                  <article className="transporter-job" key={job.id}>
                    <div className="transporter-job-top">
                      <span className="transporter-status">OPEN FOR OFFERS</span>
                      {job.budget && job.budget !== "OPEN TO OFFERS" && (
                        <span className="transporter-budget">{job.budget}</span>
                      )}
                    </div>
                    <h4 className="transporter-job-route">
                      <span>{job.pickup || "Pickup not specified"}</span>
                      <span className="transporter-route-arrow">→</span>
                      <span>{job.destination || "Destination not specified"}</span>
                    </h4>
                    <p className="transporter-job-goods"><strong>GOODS</strong> {job.goods || "Not specified"}</p>
          <p className="transporter-help"><strong>🕒 Posted:</strong> {formatMovvalTime(job.createdAt)}</p>
                    <p className="transporter-help transporter-job-distance">
                      📍 {Number.isFinite(job.distanceKm)
                        ? `${job.distanceKm.toFixed(1)} km away`
                        : "Distance unavailable"}
                    </p>
                    <div className="transporter-road-distance">
                      {roadRoutes[job.id]?.success ? (
                        <p className="transporter-help" role="status">
                          🛣️ <strong>Delivery road distance:</strong>{" "}
                          {roadRoutes[job.id].distanceKm} km
                          {" · "}
                          ⏱️ {roadRoutes[job.id].durationMinutes} min
                        </p>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="transporter-secondary-button"
                            disabled={
                              roadRouteBusy !== "" ||
                              typeof job.pickupLatitude !== "number" ||
                              typeof job.pickupLongitude !== "number" ||
                              typeof job.destinationLatitude !== "number" ||
                              typeof job.destinationLongitude !== "number"
                            }
                            onClick={() => calculateRoadDistance(job)}
                          >
                            {roadRouteBusy === job.id
                              ? "Calculating delivery route..."
                              : "🛣️ CALCULATE DELIVERY DISTANCE"}
                          </button>
                          {roadRoutes[job.id]?.error && (
                            <p className="transporter-help" role="status">
                              {roadRoutes[job.id].error}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                    {routeMapJobId === job.id ? (
                      <button
                        type="button"
                        className="transporter-secondary-button"
                        onClick={() => setRouteMapJobId("")}
                      >
                        Hide Route Map
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="transporter-secondary-button"
                        disabled={roadRouteBusy !== ""}
                        onClick={() => {
                          setRouteMapJobId(job.id)
                          if (!roadRoutes[job.id]?.routeGeometry) {
                            calculateRoadDistance(job)
                          }
                        }}
                      >
                        🗺️ VIEW ROAD ROUTE
                      </button>
                    )}
                    {routeMapJobId === job.id && (
                      roadRoutes[job.id]?.routeGeometry ? (
                        <RouteMap
                          routeGeometry={roadRoutes[job.id].routeGeometry}
                          pickupLatitude={job.pickupLatitude}
                          pickupLongitude={job.pickupLongitude}
                          destinationLatitude={job.destinationLatitude}
                          destinationLongitude={job.destinationLongitude}
                        />
                      ) : (
                        <p className="transporter-help" role="status">
                          {roadRouteBusy === job.id
                            ? "Loading road route map..."
                            : "Road route map is not available yet."}
                        </p>
                      )
                    )}
                    {job.alreadyOffered ? (
                      <button className="button button-primary full-button" type="button" disabled>Offer already submitted</button>
                    ) : (
                      <button className="button button-primary full-button transporter-job-offer-button" type="button" onClick={() => {
                        setTransporterTab("jobs")
                        setOfferMove(job)
                        setOfferPrice("")
                        setOfferPickupTime("")
                        setOfferMessage("")
                        setTransporterMessage("")
                      }}>Make an offer <Icon name="arrow" size={18} /></button>
                    )}
                  </article>
                ))}
              </div>
            </section>)}

            {transporterTab === "jobs" && offerMove && (
              <section className="transporter-panel" id="make-offer">
                <h3>Offer for this move</h3>
                <p className="transporter-help">{offerMove.pickup} → {offerMove.destination}</p>
                <form onSubmit={handleOfferSubmit}>
                  <label htmlFor="offer-price">Your price</label>
                  <input id="offer-price" value={offerPrice} onChange={(event) => setOfferPrice(event.target.value)} placeholder="e.g. USD 45" required />
                  <label htmlFor="offer-pickup-time">Proposed pickup time</label>
                  <input id="offer-pickup-time" value={offerPickupTime} onChange={(event) => setOfferPickupTime(event.target.value)} placeholder="e.g. Tomorrow, 09:00" required />
                  <label htmlFor="offer-message">Message to customer (optional)</label>
                  <input id="offer-message" value={offerMessage} onChange={(event) => setOfferMessage(event.target.value)} placeholder="Vehicle type or additional details" />
                  <button className="button button-primary full-button" type="submit" disabled={offerBusy}>
                    {offerBusy ? "Submitting offer..." : "Submit offer"}
                  </button>
                  <button className="transporter-secondary-button" type="button" onClick={() => setOfferMove(null)}>Cancel</button>
                </form>
              </section>
            )}

{transporterTab === "offers" && (() => {
  const groups = [
    {
      status: "PENDING",
      title: "🟡 Awaiting Response",
      empty: "No offers awaiting a response."
    },
    {
      status: "ACCEPTED",
      title: "🟢 Accepted Jobs",
      empty: "No accepted jobs yet."
    },
    {
      status: "DECLINED",
      title: "🔴 Not Selected",
      empty: "No offers declined by customers yet."
    },
    {
      status: "WITHDRAWN",
      title: "⚪ Withdrawn",
      empty: "No withdrawn offers."
    }
  ]

  return (
    <section className="transporter-panel" id="transporter-offers">
      <h3>My jobs ({transporterOffers.length})</h3>

      {groups.map((group) => {
        const groupOffers = transporterOffers.filter(
          (offer) => (offer.status || "PENDING") === group.status
        )

        return (
          <div className="transporter-job-group" key={group.status}>
            <h4>{group.title} ({groupOffers.length})</h4>

            {groupOffers.length === 0 ? (
              <p className="transporter-help">{group.empty}</p>
            ) : (
              <div className="transporter-job-list">
                {groupOffers.map((offer) => (
                  <article
                    className={`transporter-job transporter-offer-card ${highlightedAcceptedOfferId === offer.id ? "customer-accepted-new" : ""}`}
                    id={`transporter-offer-${offer.id}`}
                    key={offer.id}
                  >
                    {highlightedAcceptedOfferId === offer.id && (
                      <span className="customer-accepted-badge">🟢 CUSTOMER ACCEPTED</span>
                    )}
                    <h4 className="transporter-offer-price">{offer.price}</h4>

                    <p className="transporter-offer-pickup">
                      <strong>Pickup:</strong> {offer.pickupTime}
                    </p>

                    <p className="transporter-offer-status">
                      <strong>Status:</strong>
                      <span className={`transporter-offer-badge ${(offer.status || "PENDING").toLowerCase()}`}>
                        {offer.status === "DECLINED" ? "NOT SELECTED" : (offer.status || "PENDING")}
                      </span>
                    </p>

                    {offer.message && (
                      <p className="transporter-offer-message">{offer.message}</p>
                    )}

                    <OfferChat
                      offer={offer}
                      currentUser={currentUser}
                      otherName={offer.customerName || "Customer"}
                    />

                    {offer.status === "PENDING" && (
                      <button
                        className="transporter-secondary-button"
                        type="button"
                        disabled={transporterBusy}
                        onClick={() => handleTransporterOfferWithdraw(offer)}
                      >
                        Withdraw Offer
                      </button>
                    )}

                    {offer.status === "ACCEPTED" && offer.customerPhone && (
                      <div className="transporter-contact-actions transporter-customer-contact">
                        <h4>Customer contact</h4>

                        {offer.customerName && (
                          <p><strong>Customer:</strong> {offer.customerName}</p>
                        )}

                        <p><strong>Phone:</strong> {offer.customerPhone}</p>

                        <a
                          className="button button-primary"
                          href={`tel:${offer.customerPhone.replace(/[^\d+]/g, "")}`}
                        >
                          📞 Call Customer
                        </a>

                        <a
                          className="button button-primary"
                          href={`sms:${offer.customerPhone.replace(/[^\d+]/g, "")}?body=${encodeURIComponent("Hi " + (offer.customerName || "there") + ", I'm contacting you about your accepted MOVVAL transport booking.")}`}
                        >
                          💬 SMS Customer
                        </a>
                      </div>
                    )}
                  {offer.status === "ACCEPTED" && offer.bookingStatus === "DELIVERY_AWAITING_CONFIRMATION" && (
                    <p className="transporter-help">AWAITING CUSTOMER CONFIRMATION</p>
                  )}
                  {offer.status === "ACCEPTED" && ["BOOKED", "PICKUP_CONFIRMED"].includes(offer.bookingStatus) && (
                    <button
                      className="button button-primary"
                      type="button"
                      disabled={transporterBusy}
                      onClick={() => handleTransporterDeliveryComplete(offer)}
                    >
                      {transporterBusy ? "Please wait..." : "MARK DELIVERY COMPLETED"}
                    </button>
                  )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
})()}

            <button className="transporter-secondary-button" type="button" onClick={() => setTransporterOpen(false)}>Close workspace</button>
          </div>
        </div>
      ), document.body)}

            {customerLiveAlert && activeRole === "customer" && (
        <div
          className={`customer-live-alert ${customerLiveAlert.phase === "BOOKED" ? "is-booked" : ""}`}
          role="status"
          aria-live="polite"
        >
          <div className="customer-live-alert__signal"><span /></div>
          <div className="customer-live-alert__content">
            <strong>
              {customerLiveAlert.phase === "BOOKED" ? "BOOKING CONFIRMED" : "YOUR REQUEST IS LIVE"}
            </strong>
            <span>
              {customerLiveAlert.phase === "BOOKED"
                ? `Your move${customerLiveAlert.transporterName ? ` with ${customerLiveAlert.transporterName}` : ""} is now booked.`
                : "MOVVAL is monitoring your request for transporter offers."}
            </span>
          </div>
          {customerLiveAlert.phase === "LIVE" && (
            <div className="customer-live-alert__offers">
              <strong key={customerOffers.filter(item => item.moveId === customerLiveAlert.moveId).length}>
                {customerOffers.filter(item => item.moveId === customerLiveAlert.moveId).length}
              </strong>
              <span>OFFERS</span>
            </div>
          )}
          <button
            type="button"
            className="customer-live-alert__close"
            aria-label="Dismiss notification"
            onClick={() => setCustomerLiveAlert(null)}
          >×</button>
        </div>
      )}

      {notice && (
        <div className="notice-backdrop" role="presentation" onClick={() => { setNotice(''); setIncomingOfferAlert(null) }}>
          <div className="notice-dialog" role="dialog" aria-modal="true" aria-label="MOVVAL information" onClick={(event) => event.stopPropagation()}>
            <span className="notice-icon"><Icon name="truck" size={25} /></span>
            <h3>Coming up on MOVVAL</h3>
            <p>{notice}</p>
            {incomingOfferAlert?.id && (
              <button className="button button-primary full-button" onClick={handleViewIncomingOffer}>View Offer</button>
            )}
            {acceptedOfferAlert?.id && (
              <button className="button button-primary full-button" onClick={handleViewAcceptedOffer}>View Accepted Offer</button>
            )}
            <button className="transporter-secondary-button full-button" onClick={() => { setNotice(''); setIncomingOfferAlert(null); setAcceptedOfferAlert(null) }}>Got it</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
