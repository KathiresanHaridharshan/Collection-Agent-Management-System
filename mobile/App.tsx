import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
  ActivityIndicator
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SyncQueueService, QueuedVisit } from './src/services/syncQueue';

export default function App() {
  const BACKEND_URL = 'http://localhost:3000'; // local server address

  const [isOnline, setIsOnline] = useState(true);
  const [activeQueue, setActiveQueue] = useState<QueuedVisit[]>([]);
  const [syncing, setSyncing] = useState(false);

  // Form State
  const [selectedCaseNumber, setSelectedCaseNumber] = useState('CASE-2001');
  const [selectedCustomerId, setSelectedCustomerId] = useState('cust-01');
  const [selectedCustomerName, setSelectedCustomerName] = useState('Anura Kumara');
  const [outcome, setOutcome] = useState('Debtor met. Commited to partial payment.');
  const [notes, setNotes] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [isCollectingPayment, setIsCollectingPayment] = useState(false);

  const mockCases = [
    { number: 'CASE-2001', name: 'Anura Kumara', id: 'cust-01', balance: 'LKR 84,500' },
    { number: 'CASE-2005', name: 'Nimal Siripala', id: 'cust-05', balance: 'LKR 120,000' },
    { number: 'CASE-2010', name: 'Samantha Perera', id: 'cust-10', balance: 'LKR 35,000' },
  ];

  // Load queue status
  const loadQueue = async () => {
    const list = await SyncQueueService.getQueue();
    setActiveQueue(list);
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const handleLogVisit = async () => {
    if (!notes) {
      Alert.alert('Validation Error', 'Please enter visit audit notes.');
      return;
    }

    const gpsLocation = { lat: 6.9271, lng: 79.8612 }; // Colombo default coordinate

    try {
      if (isOnline) {
        // Online: Direct dispatch
        setSyncing(true);
        let endpoint = `${BACKEND_URL}/api/activities`;
        let bodyPayload: any = {
          caseId: selectedCaseNumber, // or ID
          type: 'FIELD_VISIT',
          outcome,
          notes,
          gpsLocation,
        };

        if (isCollectingPayment && paymentAmount) {
          endpoint = `${BACKEND_URL}/api/payments`;
          bodyPayload = {
            caseId: selectedCaseNumber,
            customerId: selectedCustomerId,
            amount: Number(paymentAmount),
            paymentDate: new Date().toISOString(),
            method: 'CASH',
          };
        }

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        });

        setSyncing(false);
        if (res.ok) {
          Alert.alert('Success', 'Visit logged successfully to server!');
          setNotes('');
          setPaymentAmount('');
          setIsCollectingPayment(false);
        } else {
          throw new Error('Server rejected log request. Enqueuing locally.');
        }

      } else {
        // Offline: Enqueue locally
        const visitPayload: any = {
          caseId: selectedCaseNumber,
          customerId: selectedCustomerId,
          type: isCollectingPayment ? 'PAYMENT' : 'FIELD_VISIT',
          outcome,
          notes,
          gpsLocation,
        };

        if (isCollectingPayment && paymentAmount) {
          visitPayload.amount = Number(paymentAmount);
          visitPayload.paymentMethod = 'CASH';
        }

        await SyncQueueService.enqueueVisit(visitPayload);
        Alert.alert('Offline Mode', 'Device is offline. Log saved to offline synchronization queue.');
        setNotes('');
        setPaymentAmount('');
        setIsCollectingPayment(false);
        loadQueue();
      }
    } catch (err) {
      console.warn('Network issue. Saving locally.', err);
      // Auto-fallback to local queue
      const visitPayload: any = {
        caseId: selectedCaseNumber,
        customerId: selectedCustomerId,
        type: isCollectingPayment ? 'PAYMENT' : 'FIELD_VISIT',
        outcome,
        notes,
        gpsLocation,
      };

      if (isCollectingPayment && paymentAmount) {
        visitPayload.amount = Number(paymentAmount);
        visitPayload.paymentMethod = 'CASH';
      }

      await SyncQueueService.enqueueVisit(visitPayload);
      Alert.alert('Connection Issue', 'Network error. Visit enqueued locally for safety.');
      setNotes('');
      setPaymentAmount('');
      setIsCollectingPayment(false);
      loadQueue();
    }
  };

  const handleSyncQueue = async () => {
    if (!isOnline) {
      Alert.alert('Sync Denied', 'Please toggle Online mode first before synchronizing local queue.');
      return;
    }

    setSyncing(true);
    const result = await SyncQueueService.syncQueue(BACKEND_URL);
    setSyncing(false);

    Alert.alert(
      'Sync Completed',
      `Synced: ${result.successCount} items. Failed/Remaining: ${result.failedCount} items.`
    );
    loadQueue();
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>CAMS Agent Mobile</Text>
        <Text style={styles.headerSubtitle}>Field Recovery Simulator</Text>
      </View>

      {/* Connectivity Switch */}
      <View style={styles.connectionCard}>
        <View>
          <Text style={styles.cardTitle}>Network State: {isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
          <Text style={styles.cardDesc}>Toggling OFFLINE queues logs in AsyncStorage.</Text>
        </View>
        <Switch
          value={isOnline}
          onValueChange={setIsOnline}
          trackColor={{ false: '#767577', true: '#3b82f6' }}
          thumbColor={isOnline ? '#60a5fa' : '#f4f3f4'}
        />
      </View>

      <ScrollView style={styles.scroll}>
        {/* Cases List Selector */}
        <Text style={styles.sectionTitle}>Select Assigned Case Stop</Text>
        <View style={styles.casesContainer}>
          {mockCases.map((c) => {
            const isSelected = selectedCaseNumber === c.number;
            return (
              <TouchableOpacity
                key={c.number}
                style={[styles.caseCard, isSelected && styles.caseCardSelected]}
                onPress={() => {
                  setSelectedCaseNumber(c.number);
                  setSelectedCustomerId(c.id);
                  setSelectedCustomerName(c.name);
                }}
              >
                <Text style={[styles.caseNumber, isSelected && styles.textWhite]}>{c.number}</Text>
                <Text style={[styles.caseName, isSelected && styles.textWhite]}>{c.name}</Text>
                <Text style={styles.caseBalance}>{c.balance}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Visit Form */}
        <Text style={styles.sectionTitle}>Log Visit Details ({selectedCaseNumber})</Text>
        <View style={styles.formCard}>
          <Text style={styles.label}>Outcome / Commitment Status</Text>
          <TextInput
            style={styles.input}
            value={outcome}
            onChangeText={setOutcome}
            placeholder="e.g. Debtor promised to settle balance next week"
          />

          <Text style={styles.label}>Detailed Audit Notes</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
            placeholder="Enter conversations notes, residence state details..."
          />

          {/* Payment Toggle Checklist */}
          <View style={styles.checkboxContainer}>
            <Text style={styles.label}>Collect Payment Receipt Cash?</Text>
            <Switch
              value={isCollectingPayment}
              onValueChange={setIsCollectingPayment}
            />
          </View>

          {isCollectingPayment && (
            <View style={styles.paymentInputBlock}>
              <Text style={styles.label}>Amount Collected (LKR)</Text>
              <TextInput
                style={styles.input}
                value={paymentAmount}
                onChangeText={setPaymentAmount}
                keyboardType="numeric"
                placeholder="e.g. 15000"
              />
            </View>
          )}

          <TouchableOpacity style={styles.submitBtn} onPress={handleLogVisit}>
            <Text style={styles.submitText}>Save visitation Log</Text>
          </TouchableOpacity>
        </View>

        {/* Sync Status Section */}
        <View style={styles.syncCard}>
          <View>
            <Text style={styles.cardTitle}>Offline Sync Queue</Text>
            <Text style={styles.queueCount}>{activeQueue.length} items pending sync</Text>
          </View>
          {activeQueue.length > 0 && (
            <TouchableOpacity style={styles.syncBtn} onPress={handleSyncQueue}>
              <Text style={styles.syncText}>Sync Queue</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {syncing && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Syncing logs...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
    paddingTop: 50,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  scroll: {
    padding: 20,
  },
  connectionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 15,
    borderRadius: 12,
    marginHorizontal: 20,
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#fff',
  },
  cardDesc: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#94a3b8',
    textTransform: 'uppercase',
    marginTop: 20,
    marginBottom: 10,
  },
  casesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  caseCard: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  caseCardSelected: {
    borderColor: '#3b82f6',
    backgroundColor: '#1d4ed820',
  },
  caseNumber: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#3b82f6',
  },
  caseName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#cbd5e1',
    marginTop: 4,
  },
  caseBalance: {
    fontSize: 10,
    color: '#ef4444',
    marginTop: 2,
  },
  textWhite: {
    color: '#fff',
  },
  formCard: {
    backgroundColor: '#0F172A',
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    spaceY: 10,
  },
  label: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#94a3b8',
    marginBottom: 5,
    marginTop: 5,
  },
  input: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 8,
    padding: 10,
    fontSize: 12,
    color: '#fff',
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },
  checkboxContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  paymentInputBlock: {
    marginTop: 10,
  },
  submitBtn: {
    backgroundColor: '#3b82f6',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 15,
  },
  submitText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  syncCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginTop: 20,
    marginBottom: 40,
  },
  queueCount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fbbf24',
    marginTop: 2,
  },
  syncBtn: {
    backgroundColor: '#fbbf24',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
  },
  syncText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#000',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000aa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    marginTop: 10,
    fontSize: 12,
  },
});
