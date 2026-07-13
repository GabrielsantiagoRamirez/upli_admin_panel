export const environment = {
    production: false,
    firebase: {
        apiKey: "AIzaSyC-ssBA5gFfUtlmHe4nV5AmpoXQgvR1s-A",
        authDomain: "ciervoclub-70a3c.firebaseapp.com",
        projectId: "ciervoclub-70a3c",
        storageBucket: "ciervoclub-70a3c.firebasestorage.app",
        messagingSenderId: "613568140358",
        appId: "1:613568140358:web:d53f26f590d064cb916647",
        measurementId: "G-YFPY7T2BMX"
    },

    CDNBasePAth: 'https://firebasestorage.googleapis.com/v0/b/ciervoclub-70a3c.firebasestorage.app/o/',
    CDNMediaToken: '',

    // Desarrollo: backend Cloud Run (CORS permite Origin http://localhost:4200).
    // Para backend local: 'http://localhost:5298'
    apiUrl: 'https://ciervo-backend-613568140358.southamerica-east1.run.app',
    apiBaseUrl: 'https://ciervo-backend-613568140358.southamerica-east1.run.app',
    landingUrl: 'http://localhost:4200',
    adminUrl: 'http://localhost:4200',
};
