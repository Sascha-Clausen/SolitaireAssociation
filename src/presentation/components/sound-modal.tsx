import { Modal, type ModalProps } from 'react-native';
import { useOptionalServices } from '@/presentation/services-context';
import { useSound } from '../hooks/use-sound';

/**
 * A Modal that plays the `tap` cue when Android Back closes it. Without an `onRequestClose` Back
 * does nothing, so it plays nothing. Outside a ServicesProvider it is a plain Modal.
 */
export function SoundModal(props: ModalProps) {
  const services = useOptionalServices();
  return services === null ? <Modal {...props} /> : <TappingModal {...props} />;
}

function TappingModal({ onRequestClose, ...rest }: ModalProps) {
  const playSound = useSound();
  return (
    <Modal
      {...rest}
      onRequestClose={
        onRequestClose &&
        ((event) => {
          playSound('tap');
          onRequestClose(event);
        })
      }
    />
  );
}
