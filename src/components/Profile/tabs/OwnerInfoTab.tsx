import React from 'react';

interface OwnerInfoTabProps {
    profile: {
        description?: string;
        servicioOfrecido?: string;
        motivoInversion?: string;
        regionOperaciones?: string;
        comunaOperaciones?: string;
        contacto?: string;
        contactEmail?: string;
        contactPhone?: string;
    };
    isEditing: boolean;
    editedDescription: string;
    editedServicioOfrecido: string;
    editedMotivoInversion: string;
    editedRegionOperaciones: string;
    editedComunaOperaciones: string;
    editedContactEmail: string;
    editedContactPhone: string;
    regionOptions: string[];
    availableComunas: string[];
    onDescriptionChange: (value: string) => void;
    onServicioChange: (value: string) => void;
    onMotivoChange: (value: string) => void;
    onRegionChange: (value: string) => void;
    onComunaChange: (value: string) => void;
    onContactEmailChange: (value: string) => void;
    onContactPhoneChange: (value: string) => void;
}

export const OwnerInfoTab: React.FC<OwnerInfoTabProps> = ({
    profile,
    isEditing,
    editedDescription,
    editedServicioOfrecido,
    editedMotivoInversion,
    editedRegionOperaciones,
    editedComunaOperaciones,
    editedContactEmail,
    editedContactPhone,
    regionOptions,
    availableComunas,
    onDescriptionChange,
    onServicioChange,
    onMotivoChange,
    onRegionChange,
    onComunaChange,
    onContactEmailChange,
    onContactPhoneChange
}) => {
    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm pb-10">
                <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                    <span className="w-1.5 h-6 bg-[#7400b8] rounded-full" />
                    Información General
                </h3>

                <div className="grid md:grid-cols-2 gap-8">
                    <div className="md:col-span-2">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Descripción</h4>
                        {isEditing ? (
                            <textarea
                                value={editedDescription}
                                onChange={(e) => onDescriptionChange(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-y min-h-24 text-slate-700"
                                placeholder="Describe a qué se dedica tu empresa..."
                            />
                        ) : (
                            <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                                {profile.description || <span className="italic opacity-60">Esta empresa no ha proporcionado una descripción.</span>}
                            </p>
                        )}
                    </div>

                    <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Servicio Ofrecido</h4>
                        {isEditing ? (
                            <textarea
                                value={editedServicioOfrecido}
                                onChange={(e) => onServicioChange(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-y min-h-24 text-slate-700"
                                placeholder="¿Qué servicio ofrece tu empresa?"
                            />
                        ) : (
                            <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 h-full">
                                {profile.servicioOfrecido || <span className="italic opacity-60">No especificado.</span>}
                            </p>
                        )}
                    </div>

                    <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Motivo de Inversión</h4>
                        {isEditing ? (
                            <textarea
                                value={editedMotivoInversion}
                                onChange={(e) => onMotivoChange(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-y min-h-24 text-slate-700"
                                placeholder="¿Por qué deberían invertir en tu empresa?"
                            />
                        ) : (
                            <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 h-full">
                                {profile.motivoInversion || <span className="italic opacity-60">No especificado.</span>}
                            </p>
                        )}
                    </div>

                    <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Región de Operaciones</h4>
                        {isEditing ? (
                            <select
                                value={editedRegionOperaciones}
                                onChange={(e) => onRegionChange(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-slate-700"
                            >
                                <option value="">Selecciona una región</option>
                                {regionOptions.map((region) => (
                                    <option key={region} value={region}>{region}</option>
                                ))}
                            </select>
                        ) : (
                            <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 h-full">
                                {profile.regionOperaciones || <span className="italic opacity-60">No especificado.</span>}
                            </p>
                        )}
                    </div>

                    <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Comuna de Operaciones</h4>
                        {isEditing ? (
                            <select
                                value={editedComunaOperaciones}
                                onChange={(e) => onComunaChange(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-slate-700"
                                disabled={!editedRegionOperaciones}
                            >
                                <option value="">{editedRegionOperaciones ? 'Selecciona una comuna' : 'Primero selecciona una región'}</option>
                                {availableComunas.map((comuna) => (
                                    <option key={comuna} value={comuna}>{comuna}</option>
                                ))}
                            </select>
                        ) : (
                            <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 h-full">
                                {profile.comunaOperaciones || <span className="italic opacity-60">No especificado.</span>}
                            </p>
                        )}
                    </div>

                    {/* CONTACTO EDITABLE */}
                    <div className="md:col-span-2 mt-6 pt-6 border-t border-slate-100">
                        <h4 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <svg className="w-5 h-5 text-[#5390d9]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                            Información de Contacto Público
                        </h4>

                        <div className="grid md:grid-cols-2 gap-6">
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Correo Electrónico</label>
                                {isEditing ? (
                                    <input
                                        type="email"
                                        value={editedContactEmail}
                                        onChange={(e) => onContactEmailChange(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-slate-700 placeholder-slate-400"
                                        placeholder="contacto@empresa.com"
                                    />
                                ) : (
                                    <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                                        <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-slate-400">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                            </svg>
                                        </div>
                                        <span className="text-slate-700 font-medium">{profile.contactEmail || <span className="italic text-slate-400">No especificado</span>}</span>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Número de Teléfono / WhatsApp</label>
                                {isEditing ? (
                                    <input
                                        type="tel"
                                        value={editedContactPhone}
                                        onChange={(e) => onContactPhoneChange(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-slate-700 placeholder-slate-400"
                                        placeholder="+56 9 1234 5678"
                                    />
                                ) : (
                                    <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                                        <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-slate-400">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                            </svg>
                                        </div>
                                        <span className="text-slate-700 font-medium">{profile.contactPhone || <span className="italic text-slate-400">No especificado</span>}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                        <p className="text-xs text-slate-500 mt-3">
                            ℹ️ Esta información será visible públicamente en la pestaña "Información General" para todos los visitantes.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};