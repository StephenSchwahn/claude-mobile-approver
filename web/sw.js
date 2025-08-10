// Service Worker for push notifications
self.addEventListener('push', event => {
    const options = {
        body: event.data ? event.data.text() : 'New Claude permission request',
        icon: '/icon-192.png',
        badge: '/badge-72.png',
        vibrate: [200, 100, 200],
        data: {
            dateOfArrival: Date.now(),
            primaryKey: 1
        },
        actions: [
            {
                action: 'approve',
                title: 'Approve',
                icon: '/approve-icon.png'
            },
            {
                action: 'deny',
                title: 'Deny',
                icon: '/deny-icon.png'
            }
        ]
    };
    
    event.waitUntil(
        self.registration.showNotification('Claude Permission Request', options)
    );
});

self.addEventListener('notificationclick', event => {
    const notification = event.notification;
    const action = event.action;
    
    notification.close();
    
    if (action === 'approve' || action === 'deny') {
        // Handle inline actions
        // This would need to communicate with the server
        console.log(`Action ${action} clicked`);
    } else {
        // Open the app
        event.waitUntil(
            clients.openWindow('/')
        );
    }
});

// Cache static assets
const CACHE_NAME = 'claude-approver-v1';
const urlsToCache = [
    '/',
    '/app.js',
    '/manifest.json',
    '/icon-192.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(urlsToCache))
    );
});

self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Cache hit - return response
                if (response) {
                    return response;
                }
                return fetch(event.request);
            })
    );
});