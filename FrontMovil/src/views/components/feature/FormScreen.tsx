import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Text,
  View,
  Modal,
  Pressable,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { resources, messageOf, api } from '../../../models/api/api';
import { colors, common } from '../../theme';
import Header from '../Header';
import Button from '../Button';
import Field from '../Field';
import SelectField from '../SelectField';
import DatePickerField from '../DatePickerField';
import CompareData from './CompareData';
import FileButton from './FileButton';
import styles from '../../../styles/featureStyles';
import { arr } from '../../../utils/featureUtils';
import Tab from './Tab';

// ============================================================
// UTILIDADES DE ARCHIVOS
// ============================================================

const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB (igual que el backend)

// Corrige mimetypes vacíos / incorrectos (ej: .jfif, octet-stream)
const normalizarMime = (name?: string, mime?: string | null): string => {
  if (mime && mime !== 'application/octet-stream') {
    return mime === 'image/pjpeg' ? 'image/jpeg' : mime;
  }

  const ext = (name || '').split('.').pop()?.toLowerCase();

  switch (ext) {
    case 'jpg':
    case 'jpeg':
    case 'jfif':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
      return 'image/heic';
    case 'heif':
      return 'image/heif';
    case 'pdf':
      return 'application/pdf';
    case 'doc':
      return 'application/msword';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    default:
      return 'application/octet-stream';
  }
};

// Convierte un asset de ImagePicker / DocumentPicker en el objeto
// {uri, name, type} que React Native envía dentro del FormData.
const toUploadFile = (asset: any) => {
  const uriName = String(asset?.uri || '').split('/').pop() || '';
  const name: string =
    asset?.name || asset?.fileName || uriName || `archivo-${Date.now()}.jpg`;

  return {
    uri: asset.uri,
    name,
    type: normalizarMime(name, asset?.mimeType || asset?.type),
    size: asset?.size ?? asset?.fileSize,
  };
};

export default function FormScreen({
  keyName,
  title,
  user,
  navigation,
  onDone,
}: any) {
  const [tipo, setTipo] = useState('bicicleta');
  const [marca, setMarca] = useState('');
  const [color, setColor] = useState('');
  const [serial, setSerial] = useState('');
  const [cilindraje, setCilindraje] = useState('');
  const [modelo, setModelo] = useState('');
  const [asunto, setAsunto] = useState('');
  const [descripcion, setDescripcion] = useState('');

  const [form, setForm] = useState<any>({
    tipo: 'datos_personales',
  });

  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState<any>(null);
  const [vehiclePhoto, setVehiclePhoto] = useState<any>(null);
  const [docs, setDocs] = useState<any[]>([]);

  const [fileSourceVisible, setFileSourceVisible] = useState(false);
  const [pendingSetter, setPendingSetter] =
    useState<((file: any) => void) | null>(null);

  const [fileError, setFileError] = useState('');

  const [personal, setPersonal] = useState<any>({});
  const [vehicle, setVehicle] = useState<any>(null);
  const [centers, setCenters] = useState<any[]>([]);
  const [docTypes, setDocTypes] = useState<any[]>([]);

  // ============================================================
  // Mensajes compatibles con React Native Web
  // ============================================================
  const showMessage = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  // ============================================================
  // SELECTOR WEB DE ARCHIVOS
  // Se llama directamente desde el evento del usuario (sin await
  // ni setTimeout antes del click) para que el navegador lo permita.
  // ============================================================
  const openWebFilePicker = (
    setter: (file: any) => void,
    accept: string
  ) => {
    try {
      const input = document.createElement('input');

      input.type = 'file';
      input.accept = accept;

      // Visible para el navegador pero sin afectar el diseño
      input.style.position = 'fixed';
      input.style.top = '0';
      input.style.left = '0';
      input.style.width = '1px';
      input.style.height = '1px';
      input.style.opacity = '0.01';
      input.style.pointerEvents = 'none';

      // Se elimina con retraso: algunos navegadores móviles necesitan
      // que el input siga en el DOM mientras se abre el selector.
      const removeInput = () => {
        setTimeout(() => {
          if (input.parentNode) {
            input.parentNode.removeChild(input);
          }
        }, 1000);
      };

      input.addEventListener('change', () => {
        const original = input.files?.[0];

        if (original) {
          if (original.size > MAX_FILE_SIZE) {
            setFileError('El archivo supera el máximo permitido de 8 MB.');
            removeInput();
            return;
          }

          // Se corrige el tipo MIME (ej: .jfif llega vacío)
          const fixedType = normalizarMime(original.name, original.type);

          const file =
            fixedType !== original.type
              ? new File([original], original.name, { type: fixedType })
              : original;

          setter(file);
          setFileError('');

          console.log(
            'ARCHIVO WEB SELECCIONADO:',
            file.name,
            file.type,
            file.size
          );
        }

        removeInput();
      });

      input.addEventListener('cancel', removeInput);

      document.body.appendChild(input);
      input.click();
    } catch (error) {
      console.error('ERROR ABRIENDO SELECTOR WEB:', error);
      setFileError('No fue posible abrir el selector de archivos.');
    }
  };

  // ============================================================
  // Cargar información inicial
  // ============================================================
  useEffect(() => {
    if (keyName === 'request' || keyName === 'update') {
      Promise.all([
        resources.centers(),
        resources.docs(),
        resources.myVehicles(),
      ])
        .then(([c, d, v]) => {
          setCenters(arr(c.data));
          setDocTypes(arr(d.data));

          const vv = arr(v.data)[0] || null;
          setVehicle(vv);

          if (vv) {
            setTipo(vv.tipo || 'bicicleta');
            setMarca(vv.marca || '');
            setColor(vv.color || '');

            setSerial(
              vv.tipo === 'moto'
                ? vv.placa || ''
                : vv.serial || ''
            );

            setCilindraje(vv.cilindraje || '');
            setModelo(vv.modelo || '');
          }

          if (keyName === 'update') {
            resources.user(user.id)
              .then((r) => setPersonal(r.data))
              .catch(() => {});
          }
        })
        .catch((error) => {
          console.error('ERROR CARGANDO FORMULARIO:', error);
        });
    }
  }, []);

  // ============================================================
  // Seleccionar imagen (galería)
  // ============================================================
  const pickImage = async (setter: any) => {
    setFileError('');

    if (Platform.OS === 'web') {
      openWebFilePicker(setter, 'image/*,.jfif');
      return;
    }

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        showMessage('Permiso', 'Permita acceso a las fotos');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets?.[0]) {
        setter(toUploadFile(result.assets[0]));
      }
    } catch (error) {
      console.error('ERROR AL SELECCIONAR IMAGEN:', error);
      setFileError('No fue posible seleccionar la imagen.');
    }
  };

  // ============================================================
  // Cámara
  // ============================================================
  const takePhoto = async (setter: any) => {
    if (Platform.OS === 'web') {
      pickImage(setter);
      return;
    }

    try {
      const permission =
        await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        showMessage('Permiso', 'Permita el acceso a la cámara');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets?.[0]) {
        setter(toUploadFile(result.assets[0]));
      }
    } catch (error) {
      console.error('ERROR CON LA CÁMARA:', error);
      setFileError('No fue posible abrir la cámara.');
    }
  };

  // ============================================================
  // Seleccionar documento o PDF (anexos)
  // ============================================================
  const pickFile = async (setter: any) => {
    setFileError('');

    if (Platform.OS === 'web') {
      openWebFilePicker(
        setter,
        '.pdf,.jpg,.jpeg,.jfif,.png,.webp,.doc,.docx,application/pdf,image/*'
      );
      return;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'image/*',
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const asset = result.assets[0];

      if (asset.size && asset.size > MAX_FILE_SIZE) {
        setFileError('El archivo supera el máximo permitido de 8 MB.');
        return;
      }

      setter(toUploadFile(asset));

      console.log('ANEXO SELECCIONADO:', asset.name);
    } catch (error) {
      console.error('ERROR AL SELECCIONAR ANEXO:', error);

      setFileError(
        'No fue posible seleccionar el documento. Inténtelo nuevamente.'
      );
    }
  };

  // ============================================================
  // Origen de la foto
  // ============================================================
  const chooseFileSource = (setter: any) => {
    if (Platform.OS === 'web') {
      pickImage(setter);
      return;
    }

    setPendingSetter(() => setter);
    setFileSourceVisible(true);
  };

  const closeFileSource = () => {
    setFileSourceVisible(false);
    setPendingSetter(null);
  };

  const selectFileSource = async (source: string) => {
    const setter = pendingSetter;

    if (!setter) {
      closeFileSource();
      return;
    }

    // IMPORTANTE: se cierra el modal ANTES de abrir el selector.
    // En Android/iOS, abrir un selector nativo mientras el Modal
    // sigue visible hace que el selector no aparezca.
    closeFileSource();

    // Pequeña espera para que el modal termine de cerrarse
    await new Promise((resolve) => setTimeout(resolve, 350));

    try {
      if (source === 'camera') {
        await takePhoto(setter);
      } else if (source === 'photos') {
        await pickImage(setter);
      } else if (source === 'files') {
        await pickFile(setter);
      }
    } catch (error) {
      console.error('ERROR AL SELECCIONAR ARCHIVO:', error);
      setFileError('No fue posible abrir el selector.');
    }
  };

  // ============================================================
  // Anexos por categoría
  // ============================================================
  const addCategory = (cat: string, label: string) => {
    console.log('ANEXO PRESIONADO:', cat, label);

    const saveDocument = (file: any) => {
      if (!file) return;

      console.log('GUARDANDO ANEXO:', file.name);

      setDocs((previous: any[]) => [
        ...previous.filter((item) => item.category !== cat),
        {
          name: file.name,
          file,
          category: cat,
          label,
        },
      ]);

      setFileError('');
    };

    pickFile(saveDocument);
  };

  // ============================================================
  // Envío del formulario
  // ============================================================
  const submit = async () => {
    setLoading(true);
    setFileError('');

    try {
      if (keyName === 'createCenter') {
        if (!asunto.trim() || !descripcion.trim() || !serial.trim()) {
          throw new Error(
            'Nombre, ciudad y dirección son obligatorios'
          );
        }

        await resources.createCenter({
          nombre: asunto.trim(),
          ciudad: descripcion.trim(),
          direccion: serial.trim(),
        });

        showMessage('Listo', 'Centro creado correctamente');

      } else if (keyName === 'createDoc') {
        if (!asunto.trim() || !serial.trim()) {
          throw new Error('Nombre y sigla son obligatorios');
        }

        await resources.createDoc({
          sigla: serial.trim().toUpperCase(),
          nombre_documento: asunto.trim(),
        });

        showMessage('Listo', 'Tipo de documento creado correctamente');

      } else if (keyName === 'support') {
        if (!asunto.trim() || !descripcion.trim()) {
          throw new Error('El asunto y la descripción son obligatorios');
        }

        await resources.createSupport({
          asunto: asunto.trim(),
          descripcion: descripcion.trim(),
        });

        showMessage('SENA PARKING', 'Soporte enviado correctamente');

      } else if (keyName === 'request') {
        const required =
          tipo === 'moto'
            ? ['cedula', 'tecno', 'soat', 'placa', 'propiedad']
            : ['cedula', 'serial', 'propiedad'];

        if (
          !marca.trim() ||
          !color.trim() ||
          !serial.trim() ||
          !photo ||
          !vehiclePhoto
        ) {
          throw new Error(
            'Completa los datos y las dos fotos obligatorias'
          );
        }

        if (tipo === 'moto' && (!cilindraje.trim() || !modelo.trim())) {
          throw new Error(
            'Para moto el cilindraje y modelo son obligatorios'
          );
        }

        const missing = required.filter(
          (t) => !docs.some((d: any) => d.category === t)
        );

        if (missing.length > 0) {
          setFileError(`Faltan anexos: ${missing.join(', ')}`);
          throw new Error(`Debes adjuntar: ${missing.join(', ')}`);
        }

        const fd = new FormData();

        fd.append('tipoVehiculo', tipo);
        fd.append('marca', marca.trim());
        fd.append('color', color.trim());
        fd.append('serialPlaca', serial.trim());

        fd.append(
          'cilindraje',
          tipo === 'moto' ? cilindraje.trim() : ''
        );

        fd.append(
          'modelo',
          tipo === 'moto' ? modelo.trim() : ''
        );

        fd.append('fotoAprendiz', photo);
        fd.append('fotoVehiculo', vehiclePhoto);

        docs.forEach((d: any) => {
          fd.append('documentosAnexos', d.file);
          fd.append('documentosTipos', d.category);
        });

        await resources.requestCarnet(fd);

        showMessage(
          'SENA PARKING',
          'Solicitud enviada correctamente'
        );

      } else if (keyName === 'update') {
        let actual: any = {};
        let nuevos: any = {};

        if (form.tipo === 'datos_personales') {
          actual = {
            nombres: personal.nombres,
            apellidos: personal.apellidos,
            documento: personal.documento,
            tipoDocumento: personal.tipoDocumento,
            celular: personal.celular,
            ficha: personal.ficha,
            centroFormacionId: personal.centroFormacionId,
            fechaVinculacion: personal.fechaVinculacion,
            fechaFinalizacion: personal.fechaFinalizacion,
          };

          nuevos = { ...actual };

        } else {
          actual = {
            vehiculoId: vehicle?.id,
            tipoVehiculo: vehicle?.tipo,
            marca: vehicle?.marca,
            color: vehicle?.color,
            serialPlaca:
              vehicle?.tipo === 'moto'
                ? vehicle?.placa
                : vehicle?.serial,
            cilindraje: vehicle?.cilindraje,
            modelo: vehicle?.modelo,
          };

          nuevos = {
            vehiculoId: vehicle?.id,
            tipoVehiculo: tipo,
            marca,
            color,
            serialPlaca: serial,
            cilindraje: tipo === 'moto' ? cilindraje : '',
            modelo: tipo === 'moto' ? modelo : '',
          };
        }

        const fd = new FormData();

        fd.append('tipo', form.tipo);
        fd.append('datosActuales', JSON.stringify(actual));
        fd.append('datosNuevos', JSON.stringify(nuevos));

        if (photo) {
          fd.append('fotoNueva', photo);
        }

        docs.forEach((d: any) => {
          fd.append('documentos', d.file);
          fd.append('documentosTipos', d.category);
        });

        await api.post('/api/solicitudes-actualizacion', fd);

        showMessage(
          'SENA PARKING',
          'Solicitud de actualización enviada correctamente'
        );
      }

      onDone();
      navigation.goBack();

    } catch (e) {
      showMessage('Error', messageOf(e));
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // Opciones de centros y documentos
  // ============================================================
  const centerOptions = centers.map((c) => ({
    label: `${c.nombre}${c.ciudad ? ` — ${c.ciudad}` : ''}`,
    value: String(c.id),
  }));

  const docOptions = docTypes.map((d) => ({
    label: `${d.sigla} — ${d.nombre_documento}`,
    value: d.sigla,
  }));

  // ============================================================
  // Categorías de documentos
  // ============================================================
  const requestCategories =
    tipo === 'moto'
      ? [
          ['cedula', 'Foto de la cédula'],
          ['tecno', 'Tecnomecánica'],
          ['soat', 'SOAT'],
          ['placa', 'Foto de la placa'],
          ['propiedad', 'Tarjeta de propiedad'],
        ]
      : [
          ['cedula', 'Foto de la cédula'],
          ['serial', 'Foto del serial'],
          ['propiedad', 'Tarjeta de propiedad'],
        ];

  const updateVehicleCategories =
    tipo === 'moto'
      ? [
          ['tecno', 'Tecnomecánica (opcional)'],
          ['soat', 'SOAT (opcional)'],
          ['placa', 'Foto de la placa (opcional)'],
          ['propiedad', 'Tarjeta de propiedad (opcional)'],
        ]
      : [
          ['serial', 'Foto del serial (opcional)'],
          ['propiedad', 'Tarjeta de propiedad (opcional)'],
        ];

  // ============================================================
  // Contenido del formulario
  // ============================================================
  let body: React.ReactNode;

  if (keyName === 'createCenter') {
    body = (
      <>
        <Text style={common.title}>Nuevo centro</Text>

        <Field label="NOMBRE" value={asunto} onChangeText={setAsunto} />
        <Field label="CIUDAD" value={descripcion} onChangeText={setDescripcion} />
        <Field label="DIRECCIÓN" value={serial} onChangeText={setSerial} />
      </>
    );

  } else if (keyName === 'createDoc') {
    body = (
      <>
        <Text style={common.title}>Nuevo tipo de documento</Text>

        <Field label="NOMBRE" value={asunto} onChangeText={setAsunto} />
        <Field label="SIGLA" value={serial} onChangeText={setSerial} />
      </>
    );

  } else if (keyName === 'support') {
    body = (
      <>
        <Text style={common.title}>Soporte técnico</Text>

        <Field label="ASUNTO" value={asunto} onChangeText={setAsunto} />

        <Field
          label="DESCRIPCIÓN"
          value={descripcion}
          onChangeText={setDescripcion}
          multiline
          numberOfLines={6}
        />
      </>
    );

  } else if (keyName === 'request') {
    body = (
      <>
        <Text style={common.title}>Petición de carnet</Text>

        <Text style={common.subtitle}>
          Para la primera solicitud se mantienen los documentos requeridos.
        </Text>

        <SelectField
          label="TIPO DE VEHÍCULO"
          value={tipo}
          options={[
            { label: 'Bicicleta', value: 'bicicleta' },
            { label: 'Moto', value: 'moto' },
          ]}
          onChange={(v) => {
            setTipo(v);
            setSerial('');
            setDocs([]);
          }}
        />

        <Field label="MARCA" value={marca} onChangeText={setMarca} />
        <Field label="COLOR" value={color} onChangeText={setColor} />

        <Field
          label={tipo === 'moto' ? 'PLACA' : 'SERIAL'}
          value={serial}
          onChangeText={setSerial}
        />

        {tipo === 'moto' && (
          <>
            <Field
              label="CILINDRAJE"
              value={cilindraje}
              onChangeText={setCilindraje}
              keyboardType="numeric"
            />

            <Field
              label="MODELO"
              value={modelo}
              onChangeText={setModelo}
              keyboardType="numeric"
            />
          </>
        )}

        <FileButton
          label="Foto del aprendiz"
          value={photo?.name}
          onPress={() => chooseFileSource(setPhoto)}
        />

        <FileButton
          label="Foto del vehículo"
          value={vehiclePhoto?.name}
          onPress={() => chooseFileSource(setVehiclePhoto)}
        />

        <Text style={styles.subhead}>Anexos requeridos</Text>

        {requestCategories.map(([c, l]) => (
          <FileButton
            key={c}
            label={`📎 ${l}`}
            value={docs.find((d: any) => d.category === c)?.name}
            onPress={() => addCategory(c, l)}
          />
        ))}
      </>
    );

  } else {
    body = (
      <>
        <Text style={common.title}>Actualizar datos</Text>

        <Text style={common.subtitle}>
          Solo se solicitarán los datos necesarios. La cédula no es un
          requisito documental y los anexos del vehículo son opcionales.
        </Text>

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          <Tab
            active={form.tipo === 'datos_personales'}
            text="Personales"
            onPress={() => {
              setForm({ tipo: 'datos_personales' });
              setDocs([]);
            }}
          />

          <Tab
            active={form.tipo === 'datos_vehiculo'}
            text="Vehículo"
            onPress={() => {
              setForm({ tipo: 'datos_vehiculo' });
              setDocs([]);
            }}
          />
        </View>

        {form.tipo === 'datos_personales' ? (
          <>
            <Field
              label="NOMBRES"
              value={personal.nombres || ''}
              onChangeText={(v) => setPersonal({ ...personal, nombres: v })}
            />

            <Field
              label="APELLIDOS"
              value={personal.apellidos || ''}
              onChangeText={(v) => setPersonal({ ...personal, apellidos: v })}
            />

            <Field
              label="DOCUMENTO (OPCIONAL)"
              value={personal.documento || ''}
              onChangeText={(v) => setPersonal({ ...personal, documento: v })}
            />

            <SelectField
              label="TIPO DE DOCUMENTO"
              value={personal.tipoDocumento || ''}
              options={docOptions}
              onChange={(v) =>
                setPersonal({ ...personal, tipoDocumento: v })
              }
            />

            <Field
              label="CELULAR"
              value={personal.celular || ''}
              onChangeText={(v) => setPersonal({ ...personal, celular: v })}
            />

            <Field
              label="FICHA"
              value={personal.ficha || ''}
              onChangeText={(v) => setPersonal({ ...personal, ficha: v })}
            />

            <Text style={common.label}>CENTRO ACTUAL</Text>

            <Text
              style={{
                padding: 12,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 10,
                color: colors.dark,
                backgroundColor: colors.bg,
              }}
            >
              {personal.centroFormacion?.nombre || 'No disponible'}
            </Text>

            <SelectField
              label="CENTRO DE FORMACIÓN (OPCIONAL)"
              value={String(personal.centroFormacionId || '')}
              options={centerOptions}
              onChange={(v) =>
                setPersonal({ ...personal, centroFormacionId: v })
              }
            />

            <DatePickerField
              label="Fecha de vinculación"
              value={personal.fechaVinculacion || ''}
              onChange={(v) =>
                setPersonal({ ...personal, fechaVinculacion: v })
              }
            />

            <DatePickerField
              label="Fecha de finalización"
              value={personal.fechaFinalizacion || ''}
              onChange={(v) =>
                setPersonal({ ...personal, fechaFinalizacion: v })
              }
            />

            <FileButton
              label="Foto nueva (opcional)"
              value={photo?.name}
              onPress={() => chooseFileSource(setPhoto)}
            />
          </>
        ) : (
          <>
            <CompareData
              title="DATOS ACTUALES DEL VEHÍCULO"
              data={
                vehicle
                  ? {
                      vehiculoId: vehicle.id,
                      tipoVehiculo: vehicle.tipo,
                      marca: vehicle.marca,
                      color: vehicle.color,
                      serialPlaca:
                        vehicle.tipo === 'moto'
                          ? vehicle.placa
                          : vehicle.serial,
                      cilindraje: vehicle.cilindraje,
                      modelo: vehicle.modelo,
                    }
                  : null
              }
            />

            <SelectField
              label="NUEVO TIPO"
              value={tipo}
              options={[
                { label: 'Bicicleta', value: 'bicicleta' },
                { label: 'Moto', value: 'moto' },
              ]}
              onChange={(v) => {
                setTipo(v);
                setDocs([]);
              }}
            />

            <Field label="MARCA" value={marca} onChangeText={setMarca} />
            <Field label="COLOR" value={color} onChangeText={setColor} />

            <Field
              label={tipo === 'moto' ? 'PLACA' : 'SERIAL (OPCIONAL)'}
              value={serial}
              onChangeText={setSerial}
            />

            {tipo === 'moto' && (
              <>
                <Field
                  label="CILINDRAJE"
                  value={cilindraje}
                  onChangeText={setCilindraje}
                />

                <Field
                  label="MODELO"
                  value={modelo}
                  onChangeText={setModelo}
                />
              </>
            )}

            <Text style={styles.subhead}>
              Documentos del vehículo — todos opcionales
            </Text>

            {updateVehicleCategories.map(([c, l]) => (
              <FileButton
                key={c}
                label={`📎 ${l}`}
                value={docs.find((d: any) => d.category === c)?.name}
                onPress={() => addCategory(c, l)}
              />
            ))}
          </>
        )}
      </>
    );
  }

  // ============================================================
  // Renderizado
  // ============================================================
  return (
    <View style={common.screen}>
      <Header title={title} navigation={navigation} onMenu={() => {}} />

      <ScrollView
        contentContainerStyle={common.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={common.card}>
          {body}

          {fileError ? (
            <Text
              style={{
                color: '#B00020',
                fontWeight: '800',
                marginVertical: 8,
                textAlign: 'center',
              }}
            >
              {fileError}
            </Text>
          ) : null}

          <Button
            title="ENVIAR / GUARDAR"
            onPress={submit}
            loading={loading}
          />
        </View>
      </ScrollView>

      {/* Selector de origen de archivos para Android/iOS */}
      <Modal
        visible={fileSourceVisible}
        transparent
        animationType="fade"
        onRequestClose={closeFileSource}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              width: '100%',
              maxWidth: 380,
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              padding: 20,
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: '800',
                marginBottom: 8,
                color: colors.dark,
              }}
            >
              Seleccionar archivo
            </Text>

            <Text style={{ color: colors.muted, marginBottom: 18 }}>
              ¿De dónde deseas seleccionar el archivo?
            </Text>

            <Pressable
              onPress={() => selectFileSource('camera')}
              style={{
                padding: 15,
                borderRadius: 10,
                backgroundColor: colors.bg,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: colors.dark, fontWeight: '700' }}>
                Tomar fotografía
              </Text>
            </Pressable>

            <Pressable
              onPress={() => selectFileSource('photos')}
              style={{
                padding: 15,
                borderRadius: 10,
                backgroundColor: colors.bg,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: colors.dark, fontWeight: '700' }}>
                Seleccionar de fotos
              </Text>
            </Pressable>

            <Pressable
              onPress={() => selectFileSource('files')}
              style={{
                padding: 15,
                borderRadius: 10,
                backgroundColor: colors.bg,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: colors.dark, fontWeight: '700' }}>
                Buscar en archivos
              </Text>
            </Pressable>

            <Pressable
              onPress={closeFileSource}
              style={{ padding: 12, alignItems: 'center', marginTop: 4 }}
            >
              <Text style={{ color: colors.muted, fontWeight: '700' }}>
                Cancelar
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}