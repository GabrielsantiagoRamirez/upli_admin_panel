// Configuración pública del entorno. No incluir credenciales de Tupana.
export const transConecta = {
    firebase: {
        apiKey: 'AIzaSyAUtVD8Zt2DFUpl8cFzEtTTh6jxfW6y86c',
        authDomain: 'uplipay-ubitt.firebaseapp.com',
        projectId: 'uplipay-ubitt',
        storageBucket: 'uplipay-ubitt.firebasestorage.app',
        messagingSenderId: '420721280337',
        appId: '1:420721280337:web:ubitt-trans-conecta',
        measurementId: '',
    },
    CDNBasePAth: 'https://firebasestorage.googleapis.com/v0/b/uplipay-ubitt.firebasestorage.app/o/',
    CDNMediaToken: '',
    apiUrl: 'https://api.ciervo.club',
    apiBaseUrl: 'https://api.ciervo.club',
    landingUrl: '',
    adminUrl: '',
};

export function hasTransConectaConfiguration(): boolean {
    try {
        const api = new URL(transConecta.apiBaseUrl);
        const firebase = transConecta.firebase;
        return api.protocol === 'https:' &&
            !api.username && !api.password && !api.search && !api.hash &&
            transConecta.apiUrl === transConecta.apiBaseUrl &&
            Boolean(firebase.projectId && firebase.apiKey && firebase.appId &&
                firebase.authDomain && firebase.storageBucket && firebase.messagingSenderId);
    } catch {
        return false;
    }
}
