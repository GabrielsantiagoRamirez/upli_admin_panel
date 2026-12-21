// Configuración pública del entorno. No incluir credenciales de Tupana.
export const transConecta = {
    firebase: {
        apiKey: '',
        authDomain: '',
        projectId: '',
        storageBucket: '',
        messagingSenderId: '',
        appId: '',
        measurementId: '',
    },
    CDNBasePAth: '',
    CDNMediaToken: '',
    apiUrl: '',
    apiBaseUrl: '',
    landingUrl: '',
    adminUrl: '',
};

export function hasTransConectaConfiguration(): boolean {
    try {
        const api = new URL(transConecta.apiBaseUrl);
        const firebase = transConecta.firebase;
        return api.protocol === 'https:' &&
            !api.username && !api.password && !api.search && !api.hash &&
            api.hostname !== 'ciervo.club' && !api.hostname.endsWith('.ciervo.club') &&
            transConecta.apiUrl === transConecta.apiBaseUrl &&
            firebase.projectId !== 'ciervoclub-70a3c' &&
            Boolean(firebase.projectId && firebase.apiKey && firebase.appId &&
                firebase.authDomain && firebase.storageBucket && firebase.messagingSenderId);
    } catch {
        return false;
    }
}
