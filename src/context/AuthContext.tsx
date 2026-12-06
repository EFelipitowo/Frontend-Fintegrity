/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';
import type { ReactNode } from 'react';
import { API_URL } from '../services/api';

export type UserRole = 'company' | 'sponsor' | 'admin';

export interface User {
    accountId: string;
    email: string;
    role: UserRole;
    platformRole?: string;
    name: string;
    avatarInitials: string;
    rut?: string; 
    firstName?: string;
    lastName?: string;
}

export interface DecodedToken {
    accountId?: string;
    id?: string;
    sub?: string;
    email?: string;
    platformRole?: string;
    iat?: number;
    exp?: number;
}

export interface PersonDTO {
    firstName: string;
    lastName: string;
    rut: string;
}

export interface SignUpDTO {
    email: string;
    password: string;
    accountTypeId: string;
    person: PersonDTO;
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (signupData: SignUpDTO) => Promise<void>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Cargar token y usuario al iniciar la app (Validación Proactiva)
    useEffect(() => {
        const loadStoredAuth = () => {
            const storedToken = localStorage.getItem('accessToken');
            const storedUser = localStorage.getItem('user');
            
            if (storedToken && storedToken !== 'undefined' && storedToken !== 'null') {
                try {
                    // Decodificamos el token para ver si ya expiró ANTES de dar acceso
                    const decodedToken = jwtDecode<DecodedToken>(storedToken);
                    const currentTime = Date.now() / 1000;

                    if (decodedToken.exp && decodedToken.exp < currentTime) {
                        console.warn("⏱️ El token ha expirado. Redirigiendo al login...");
                        throw new Error("Token expirado"); // Dispara el catch para limpiar
                    }

                    // Si el token es válido, seteamos los estados
                    setToken(storedToken);
                    
                    if (storedUser) {
                        setUser(JSON.parse(storedUser));
                    }
                } catch (error) {
                    console.error('Sesión inválida o expirada:', error);
                    localStorage.removeItem('accessToken');
                    localStorage.removeItem('user');
                    setToken(null);
                    setUser(null);
                    
                    // Si estamos en una vista protegida, lo sacamos de inmediato
                    if (window.location.pathname !== '/' && window.location.pathname !== '/login') {
                        window.location.replace('/');
                    }
                }
            }
            setIsLoading(false);
        };

        loadStoredAuth();
    }, []);

    // Escuchar evento de Token Expirado desde api.ts (Validación Reactiva)
    useEffect(() => {
        const handleUnauthorized = () => {
            console.warn('⚠️ Token expirado detectado por la API. Cerrando sesión automáticamente...');
            
            localStorage.removeItem('accessToken');
            localStorage.removeItem('user');
            setToken(null);
            setUser(null);
            
            // Usamos replace() en lugar de href para forzar la redirección sin botón de "Atrás"
            if (window.location.pathname !== '/' && window.location.pathname !== '/login') {
                window.location.replace('/'); 
            }
        };

        window.addEventListener('unauthorized', handleUnauthorized);
        return () => window.removeEventListener('unauthorized', handleUnauthorized);
    }, []);

    const login = async (email: string, password: string) => {
        setIsLoading(true);
        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Error en las credenciales');
            }

            const accessToken = result?.data?.accessToken ?? result?.data?.token;

            if (!accessToken) {
                throw new Error('El servidor no devolvió un accessToken');
            }
            
            localStorage.setItem('accessToken', accessToken);
            setToken(accessToken);

            let decodedToken: DecodedToken = {};
            try {
                decodedToken = jwtDecode<DecodedToken>(accessToken);
            } catch (err) {
                console.error("No se pudo decodificar el token:", err);
            }

            const emailParts = email.split('@');
            const userName = emailParts[0] || 'Usuario';
            const initials = email.length >= 2 ? email.substring(0, 2).toUpperCase() : 'U';
            
            const realAccountId = decodedToken.accountId || decodedToken.id || decodedToken.sub || '1';
            const realPlatformRole = decodedToken.platformRole;
            
            const loggedUser: User = {
                accountId: String(realAccountId), 
                email: email,
                role: email.toLowerCase().includes('corfo') ? 'sponsor' : 'company', 
                platformRole: realPlatformRole,
                name: userName.toUpperCase(),
                avatarInitials: initials
            };
            
            localStorage.setItem('user', JSON.stringify(loggedUser));
            setUser(loggedUser);

            console.log('✅ Login exitoso - Usuario:', loggedUser);

        } catch (error) {
            console.error('❌ Error en login:', error);
            localStorage.removeItem('accessToken');
            localStorage.removeItem('user');
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const register = async (signupData: SignUpDTO) => {
        setIsLoading(true);
        try {
            const response = await fetch(`${API_URL}/auth/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(signupData)
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Error al registrar la cuenta');
            }

            console.log('✅ Registro exitoso');

        } catch (error) {
            console.error('❌ Error en registro:', error);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const logout = () => {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('user');
        setToken(null);
        setUser(null);
        console.log('👋 Sesión cerrada');
        
        // Redirigir al inicio al hacer logout manual
        if (window.location.pathname !== '/' && window.location.pathname !== '/login') {
            window.location.replace('/');
        }
    };

    return (
        <AuthContext.Provider value={{ user, token, isLoading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth debe ser usado dentro de un AuthProvider');
    return context;
};