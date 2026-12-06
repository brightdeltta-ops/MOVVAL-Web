import { useLayoutEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './RouteMap.css'

export default function RouteMap({
  routeGeometry,
  pickupLatitude,
  pickupLongitude,
  destinationLatitude,
  destinationLongitude,
  showStreetZoom = false,
  liveTransporterLatitude = null,
  liveTransporterLongitude = null
}) {
  const mapContainer = useRef(null)
  const mapInstance = useRef(null)
  const transporterMarker = useRef(null)
  const [mapVersion, setMapVersion] = useState(0)
  const [mapError, setMapError] = useState('')
  const [mapLoading, setMapLoading] = useState(true)

  useLayoutEffect(() => {
    if (!mapContainer.current || !routeGeometry) return

    setMapLoading(true)

    let map = null
    let resizeTimer = null
    let loadingTimer = null

    try {
      const coordinates = [
        pickupLatitude,
        pickupLongitude,
        destinationLatitude,
        destinationLongitude
      ]

      if (!coordinates.every(Number.isFinite)) {
        throw new Error('Pickup or destination coordinates are invalid.')
      }

      if (typeof routeGeometry !== 'object') {
        throw new Error('The routing service returned invalid map geometry.')
      }

      setMapError('')
      setMapLoading(true)

      map = L.map(mapContainer.current, {
        zoomControl: true,
        preferCanvas: true
      })
      mapInstance.current = map

      map.setView([pickupLatitude, pickupLongitude], 12)

      const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      })
      tileLayer.once('load', () => {
        setMapLoading(false)
        if (loadingTimer) clearTimeout(loadingTimer)
      })
      tileLayer.addTo(map)
      loadingTimer = setTimeout(() => setMapLoading(false), 12000)

      const routeLayer = L.geoJSON(routeGeometry, {
        style: {
          color: '#1769aa',
            weight: 6,
            opacity: 0.95
        }
      }).addTo(map)

      const pickupMarker = L.circleMarker(
        [pickupLatitude, pickupLongitude],
        {
          radius: 10,
          color: '#ffffff',
          weight: 3,
          fillColor: '#16a34a',
          fillOpacity: 1
        }
      ).bindTooltip('PICKUP', {
          permanent: true,
          direction: 'top',
          offset: [0, -8],
          className: 'movval-map-label movval-pickup-label'
        }).addTo(map)

      const destinationMarker = L.circleMarker(
        [destinationLatitude, destinationLongitude],
        {
          radius: 10,
          color: '#ffffff',
          weight: 3,
          fillColor: '#dc2626',
          fillOpacity: 1
        }
      ).bindTooltip('DESTINATION', {
          permanent: true,
          direction: 'top',
          offset: [0, -8],
          className: 'movval-map-label movval-destination-label'
        }).addTo(map)

      const bounds = L.featureGroup([
        routeLayer,
        pickupMarker,
        destinationMarker
      ]).getBounds()

      if (bounds.isValid()) {
        map.fitBounds(bounds, {
            padding: [20, 20],
            maxZoom: 17
          })
      } else {
        map.setView([pickupLatitude, pickupLongitude], 12)
      }

      resizeTimer = setTimeout(() => map.invalidateSize(), 100)
    } catch (error) {
      setMapLoading(false)
      console.error('MOVVAL route map initialisation failed:', error)
      setMapError(error.stack || error.message || 'The road map could not be displayed.')

    }

    const mapContainerElement = mapContainer.current

    return () => {
      if (resizeTimer) clearTimeout(resizeTimer)
        if (loadingTimer) clearTimeout(loadingTimer)

      if (mapInstance.current === map) mapInstance.current = null
      transporterMarker.current = null
      if (map) {
        try {
          map.remove()
        } catch (error) {
          console.warn('MOVVAL Leaflet cleanup warning:', error)

          if (mapContainerElement) {
            mapContainerElement.innerHTML = ''
          }
        }
      }
    }
  }, [
    routeGeometry,
    pickupLatitude,
    pickupLongitude,
    destinationLatitude,
    destinationLongitude
  ])

  useLayoutEffect(() => {
    const map = mapInstance.current
    if (!map) return

    const validLocation =
      Number.isFinite(liveTransporterLatitude) &&
      Number.isFinite(liveTransporterLongitude) &&
      Math.abs(liveTransporterLatitude) <= 90 &&
      Math.abs(liveTransporterLongitude) <= 180

    if (!validLocation) {
      if (transporterMarker.current) {
        map.removeLayer(transporterMarker.current)
        transporterMarker.current = null
      }
      return
    }

    const location = [
      liveTransporterLatitude,
      liveTransporterLongitude
    ]

    if (transporterMarker.current) {
      transporterMarker.current.setLatLng(location)
    } else {
      transporterMarker.current = L.circleMarker(location, {
        radius: 12,
        color: '#ffffff',
        weight: 3,
        fillColor: '#2563eb',
        fillOpacity: 1
      })
        .bindTooltip('TRANSPORTER LIVE', {
          permanent: true,
          direction: 'top',
          offset: [0, -9],
          className: 'movval-map-label'
        })
        .addTo(map)
    }
  }, [
    liveTransporterLatitude,
    liveTransporterLongitude,
    mapVersion
  ])

  return (
    <>
      <div className="movval-route-map-wrapper">
        {showStreetZoom && (
          <button
            type="button"
            className="movval-map-street-zoom"
            onClick={() => {
              const activeMap = mapInstance.current
              if (activeMap) activeMap.setZoom(Math.min(activeMap.getZoom() + 3, 18))
            }}
            aria-label="Zoom in to street detail"
          >
            Street detail +
          </button>
        )}
          <div
            className="movval-route-map"
            ref={mapContainer}
            role="application"
            aria-label="Pickup to destination road route map"
          />
          {mapLoading && !mapError && (
            <div className="movval-map-loading" role="status" aria-live="polite">
              <span className="movval-map-spinner" />
              <strong>Preparing your route map…</strong>
              <span>Finding the route between pickup and destination.</span>
            </div>
          )}
        </div>
      {mapError && (
        <p className="transporter-help" role="alert">
          Map error: {mapError}
        </p>
      )}
    </>
  )
}
