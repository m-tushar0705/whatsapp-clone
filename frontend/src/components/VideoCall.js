import React, { useEffect, useRef, useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { FiPhone, FiPhoneOff, FiVideo, FiVideoOff, FiMic, FiMicOff } from 'react-icons/fi';
import './VideoCall.css';

const VideoCall = ({ callData, isOutgoing, onEndCall }) => {
    const [localStream, setLocalStream] = useState(null);
    const [remoteStream, setRemoteStream] = useState(null);
    const [callStatus, setCallStatus] = useState(isOutgoing ? 'calling' : 'incoming');
    const [isMuted, setIsMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);
    
    const localVideoRef = useRef();
    const remoteVideoRef = useRef();
    const peerConnectionRef = useRef();
    const { socket } = useSocket();

    const configuration = {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
        ]
    };

    useEffect(() => {
        if (isOutgoing) {
            initiateCall();
        }

        return () => {
            endCall();
        };
    }, []);

    useEffect(() => {
        if (socket) {
            socket.on('call_answered', handleCallAnswered);
            socket.on('call_rejected', handleCallRejected);
            socket.on('call_ended', handleCallEnded);
            socket.on('ice_candidate', handleIceCandidate);
        }

        return () => {
            if (socket) {
                socket.off('call_answered');
                socket.off('call_rejected');
                socket.off('call_ended');
                socket.off('ice_candidate');
            }
        };
    }, [socket]);

    const initiateCall = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: callData.callType === 'video',
                audio: true
            });

            setLocalStream(stream);
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = stream;
            }

            const pc = new RTCPeerConnection(configuration);
            peerConnectionRef.current = pc;

            stream.getTracks().forEach(track => {
                pc.addTrack(track, stream);
            });

            pc.ontrack = (event) => {
                setRemoteStream(event.streams[0]);
                if (remoteVideoRef.current) {
                    remoteVideoRef.current.srcObject = event.streams[0];
                }
            };

            pc.onicecandidate = (event) => {
                if (event.candidate) {
                    socket.emit('ice_candidate', {
                        receiverId: callData.receiverId,
                        candidate: event.candidate
                    });
                }
            };

            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);

            socket.emit('call_user', {
                receiverId: callData.receiverId,
                callType: callData.callType,
                offer
            });
        } catch (error) {
            console.error('Error initiating call:', error);
        }
    };

    const answerCall = async () => {
        try {
            setCallStatus('connected');

            const stream = await navigator.mediaDevices.getUserMedia({
                video: callData.callType === 'video',
                audio: true
            });

            setLocalStream(stream);
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = stream;
            }

            const pc = new RTCPeerConnection(configuration);
            peerConnectionRef.current = pc;

            stream.getTracks().forEach(track => {
                pc.addTrack(track, stream);
            });

            pc.ontrack = (event) => {
                setRemoteStream(event.streams[0]);
                if (remoteVideoRef.current) {
                    remoteVideoRef.current.srcObject = event.streams[0];
                }
            };

            pc.onicecandidate = (event) => {
                if (event.candidate) {
                    socket.emit('ice_candidate', {
                        receiverId: callData.callerId,
                        candidate: event.candidate
                    });
                }
            };

            await pc.setRemoteDescription(new RTCSessionDescription(callData.offer));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            socket.emit('answer_call', {
                callId: callData.callId,
                callerId: callData.callerId,
                answer
            });
        } catch (error) {
            console.error('Error answering call:', error);
        }
    };

    const handleCallAnswered = async ({ answer }) => {
        setCallStatus('connected');
        if (peerConnectionRef.current) {
            await peerConnectionRef.current.setRemoteDescription(
                new RTCSessionDescription(answer)
            );
        }
    };

    const handleIceCandidate = async ({ candidate }) => {
        if (peerConnectionRef.current) {
            await peerConnectionRef.current.addIceCandidate(
                new RTCIceCandidate(candidate)
            );
        }
    };

    const handleCallRejected = () => {
        setCallStatus('rejected');
        setTimeout(() => endCall(), 2000);
    };

    const handleCallEnded = () => {
        endCall();
    };

    const rejectCall = () => {
        socket.emit('reject_call', {
            callId: callData.callId,
            callerId: callData.callerId
        });
        onEndCall();
    };

    const endCall = () => {
        if (localStream) {
            localStream.getTracks().forEach(track => track.stop());
        }
        if (peerConnectionRef.current) {
            peerConnectionRef.current.close();
        }

        socket.emit('end_call', {
            callId: callData.callId,
            receiverId: isOutgoing ? callData.receiverId : callData.callerId
        });

        onEndCall();
    };

    const toggleMute = () => {
        if (localStream) {
            const audioTrack = localStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                setIsMuted(!isMuted);
            }
        }
    };

    const toggleVideo = () => {
        if (localStream) {
            const videoTrack = localStream.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled;
                setIsVideoOff(!isVideoOff);
            }
        }
    };

    return (
        <div className="video-call-container">
            <div className="call-header">
                <h3>{isOutgoing ? callData.receiverName : callData.callerName}</h3>
                <p className="call-status">
                    {callStatus === 'calling' && 'Calling...'}
                    {callStatus === 'incoming' && 'Incoming call...'}
                    {callStatus === 'connected' && 'Connected'}
                    {callStatus === 'rejected' && 'Call rejected'}
                </p>
            </div>

            <div className="video-container">
                {callData.callType === 'video' && (
                    <>
                        <video
                            ref={remoteVideoRef}
                            className="remote-video"
                            autoPlay
                            playsInline
                        />
                        <video
                            ref={localVideoRef}
                            className="local-video"
                            autoPlay
                            playsInline
                            muted
                        />
                    </>
                )}

                {callData.callType === 'audio' && (
                    <div className="audio-call-avatar">
                        <div className="avatar-large">
                            {(isOutgoing ? callData.receiverName : callData.callerName)?.charAt(0).toUpperCase()}
                        </div>
                    </div>
                )}
            </div>

            <div className="call-controls">
                {callStatus === 'incoming' ? (
                    <>
                        <button className="control-btn reject" onClick={rejectCall}>
                            <FiPhoneOff />
                        </button>
                        <button className="control-btn accept" onClick={answerCall}>
                            <FiPhone />
                        </button>
                    </>
                ) : (
                    <>
                        <button
                            className={`control-btn ${isMuted ? 'active' : ''}`}
                            onClick={toggleMute}
                        >
                            {isMuted ? <FiMicOff /> : <FiMic />}
                        </button>

                        {callData.callType === 'video' && (
                            <button
                                className={`control-btn ${isVideoOff ? 'active' : ''}`}
                                onClick={toggleVideo}
                            >
                                {isVideoOff ? <FiVideoOff /> : <FiVideo />}
                            </button>
                        )}

                        <button className="control-btn end-call" onClick={endCall}>
                            <FiPhoneOff />
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

export default VideoCall;