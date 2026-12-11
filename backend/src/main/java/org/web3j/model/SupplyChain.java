package org.web3j.model;

import io.reactivex.Flowable;
import io.reactivex.functions.Function;
import java.math.BigInteger;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import org.web3j.abi.EventEncoder;
import org.web3j.abi.TypeReference;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Bool;
import org.web3j.abi.datatypes.DynamicArray;
import org.web3j.abi.datatypes.Event;
import org.web3j.abi.datatypes.Type;
import org.web3j.abi.datatypes.Utf8String;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.crypto.Credentials;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.DefaultBlockParameter;
import org.web3j.protocol.core.RemoteFunctionCall;
import org.web3j.protocol.core.methods.request.EthFilter;
import org.web3j.protocol.core.methods.response.BaseEventResponse;
import org.web3j.protocol.core.methods.response.Log;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.tuples.generated.Tuple6;
import org.web3j.tuples.generated.Tuple7;
import org.web3j.tuples.generated.Tuple8;
import org.web3j.tuples.generated.Tuple9;
import org.web3j.tx.Contract;
import org.web3j.tx.TransactionManager;
import org.web3j.tx.gas.ContractGasProvider;

/**
 * <p>Auto generated code.
 * <p><strong>Do not modify!</strong>
 * <p>Please use the <a href="https://docs.web3j.io/command_line.html">web3j command line tools</a>,
 * or the org.web3j.codegen.SolidityFunctionWrapperGenerator in the 
 * <a href="https://github.com/web3j/web3j/tree/master/codegen">codegen module</a> to update.
 *
 * <p>Generated with web3j version 4.8.7.
 */
@SuppressWarnings("rawtypes")
public class SupplyChain extends Contract {
    public static final String BINARY = "Bin file was not provided";

    public static final String FUNC_CREATEMANUFACTUREDBATCH = "createManufacturedBatch";

    public static final String FUNC_CREATEREQUEST = "createRequest";

    public static final String FUNC_DELETEREQUEST = "deleteRequest";

    public static final String FUNC_DISTRIBUTORTORETAILER = "distributorToRetailer";

    public static final String FUNC_FARMERTOSUPPLIER = "farmerToSupplier";

    public static final String FUNC_GETAUTHORITYINSPECTION = "getAuthorityInspection";

    public static final String FUNC_GETBATCHMANUFACTURERINSPECTIONS = "getBatchManufacturerInspections";

    public static final String FUNC_GETBATCHRETAILERALLOCATIONS = "getBatchRetailerAllocations";

    public static final String FUNC_GETMANUFACTUREDBATCH = "getManufacturedBatch";

    public static final String FUNC_GETMANUFACTUREDBATCHCOUNT = "getManufacturedBatchCount";

    public static final String FUNC_GETMANUFACTURERINSPECTION = "getManufacturerInspection";

    public static final String FUNC_GETRAWBATCH = "getRawBatch";

    public static final String FUNC_GETRAWBATCHCOUNT = "getRawBatchCount";

    public static final String FUNC_GETRAWBATCHMANUFACTUREDBATCHES = "getRawBatchManufacturedBatches";

    public static final String FUNC_GETREQUEST = "getRequest";

    public static final String FUNC_GETREQUESTAUTHORITYINSPECTIONS = "getRequestAuthorityInspections";

    public static final String FUNC_GETREQUESTCOUNT = "getRequestCount";

    public static final String FUNC_GETRETAILERALLOCATION = "getRetailerAllocation";

    public static final String FUNC_GETRETAILERALLOCATIONCOUNT = "getRetailerAllocationCount";

    public static final String FUNC_GETSOURCERAWBATCHES = "getSourceRawBatches";

    public static final String FUNC_MANUFACTURERTODISTRIBUTOR = "manufacturerToDistributor";

    public static final String FUNC_RECALLPRODUCT = "recallProduct";

    public static final String FUNC_RECORDAUTHORITYINSPECTION = "recordAuthorityInspection";

    public static final String FUNC_RECORDMANUFACTURERINSPECTION = "recordManufacturerInspection";

    public static final String FUNC_SUPPLIERTOMANUFACTURER = "supplierToManufacturer";

    public static final Event AUTHORITYINSPECTIONRECORDED_EVENT = new Event("AuthorityInspectionRecorded", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Utf8String>() {}));
    ;

    public static final Event FARMERTOSUPPLIERTRANSFERRED_EVENT = new Event("FarmerToSupplierTransferred", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Address>(true) {}));
    ;

    public static final Event MANUFACTUREDBATCHCREATED_EVENT = new Event("ManufacturedBatchCreated", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Utf8String>() {}, new TypeReference<Uint256>() {}));
    ;

    public static final Event MANUFACTURERINSPECTIONRECORDED_EVENT = new Event("ManufacturerInspectionRecorded", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Utf8String>() {}));
    ;

    public static final Event MANUFACTURERTODISTRIBUTORTRANSFERRED_EVENT = new Event("ManufacturerToDistributorTransferred", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Address>(true) {}));
    ;

    public static final Event PRODUCTRECALLED_EVENT = new Event("ProductRecalled", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Utf8String>() {}));
    ;

    public static final Event RAWBATCHCREATED_EVENT = new Event("RawBatchCreated", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Address>() {}));
    ;

    public static final Event REQUESTCREATED_EVENT = new Event("RequestCreated", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Utf8String>() {}, new TypeReference<Uint256>() {}));
    ;

    public static final Event REQUESTDELETED_EVENT = new Event("RequestDeleted", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}));
    ;

    public static final Event RETAILERALLOCATIONCREATED_EVENT = new Event("RetailerAllocationCreated", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Address>() {}, new TypeReference<Uint256>() {}));
    ;

    public static final Event SUPPLIERTOMANUFACTURERTRANSFERRED_EVENT = new Event("SupplierToManufacturerTransferred", 
            Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>(true) {}, new TypeReference<Address>(true) {}, new TypeReference<Address>(true) {}));
    ;

    @Deprecated
    protected SupplyChain(String contractAddress, Web3j web3j, Credentials credentials, BigInteger gasPrice, BigInteger gasLimit) {
        super(BINARY, contractAddress, web3j, credentials, gasPrice, gasLimit);
    }

    protected SupplyChain(String contractAddress, Web3j web3j, Credentials credentials, ContractGasProvider contractGasProvider) {
        super(BINARY, contractAddress, web3j, credentials, contractGasProvider);
    }

    @Deprecated
    protected SupplyChain(String contractAddress, Web3j web3j, TransactionManager transactionManager, BigInteger gasPrice, BigInteger gasLimit) {
        super(BINARY, contractAddress, web3j, transactionManager, gasPrice, gasLimit);
    }

    protected SupplyChain(String contractAddress, Web3j web3j, TransactionManager transactionManager, ContractGasProvider contractGasProvider) {
        super(BINARY, contractAddress, web3j, transactionManager, contractGasProvider);
    }

    public List<AuthorityInspectionRecordedEventResponse> getAuthorityInspectionRecordedEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(AUTHORITYINSPECTIONRECORDED_EVENT, transactionReceipt);
        ArrayList<AuthorityInspectionRecordedEventResponse> responses = new ArrayList<AuthorityInspectionRecordedEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            AuthorityInspectionRecordedEventResponse typedResponse = new AuthorityInspectionRecordedEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.inspectionId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.requestId = (BigInteger) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.authority = (String) eventValues.getIndexedValues().get(2).getValue();
            typedResponse.result = (String) eventValues.getNonIndexedValues().get(0).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<AuthorityInspectionRecordedEventResponse> authorityInspectionRecordedEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, AuthorityInspectionRecordedEventResponse>() {
            @Override
            public AuthorityInspectionRecordedEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(AUTHORITYINSPECTIONRECORDED_EVENT, log);
                AuthorityInspectionRecordedEventResponse typedResponse = new AuthorityInspectionRecordedEventResponse();
                typedResponse.log = log;
                typedResponse.inspectionId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.requestId = (BigInteger) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.authority = (String) eventValues.getIndexedValues().get(2).getValue();
                typedResponse.result = (String) eventValues.getNonIndexedValues().get(0).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<AuthorityInspectionRecordedEventResponse> authorityInspectionRecordedEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(AUTHORITYINSPECTIONRECORDED_EVENT));
        return authorityInspectionRecordedEventFlowable(filter);
    }

    public List<FarmerToSupplierTransferredEventResponse> getFarmerToSupplierTransferredEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(FARMERTOSUPPLIERTRANSFERRED_EVENT, transactionReceipt);
        ArrayList<FarmerToSupplierTransferredEventResponse> responses = new ArrayList<FarmerToSupplierTransferredEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            FarmerToSupplierTransferredEventResponse typedResponse = new FarmerToSupplierTransferredEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.rawBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.farmer = (String) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.supplier = (String) eventValues.getIndexedValues().get(2).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<FarmerToSupplierTransferredEventResponse> farmerToSupplierTransferredEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, FarmerToSupplierTransferredEventResponse>() {
            @Override
            public FarmerToSupplierTransferredEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(FARMERTOSUPPLIERTRANSFERRED_EVENT, log);
                FarmerToSupplierTransferredEventResponse typedResponse = new FarmerToSupplierTransferredEventResponse();
                typedResponse.log = log;
                typedResponse.rawBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.farmer = (String) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.supplier = (String) eventValues.getIndexedValues().get(2).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<FarmerToSupplierTransferredEventResponse> farmerToSupplierTransferredEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(FARMERTOSUPPLIERTRANSFERRED_EVENT));
        return farmerToSupplierTransferredEventFlowable(filter);
    }

    public List<ManufacturedBatchCreatedEventResponse> getManufacturedBatchCreatedEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(MANUFACTUREDBATCHCREATED_EVENT, transactionReceipt);
        ArrayList<ManufacturedBatchCreatedEventResponse> responses = new ArrayList<ManufacturedBatchCreatedEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            ManufacturedBatchCreatedEventResponse typedResponse = new ManufacturedBatchCreatedEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.manufacturedBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.productName = (String) eventValues.getNonIndexedValues().get(0).getValue();
            typedResponse.quantity = (BigInteger) eventValues.getNonIndexedValues().get(1).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<ManufacturedBatchCreatedEventResponse> manufacturedBatchCreatedEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, ManufacturedBatchCreatedEventResponse>() {
            @Override
            public ManufacturedBatchCreatedEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(MANUFACTUREDBATCHCREATED_EVENT, log);
                ManufacturedBatchCreatedEventResponse typedResponse = new ManufacturedBatchCreatedEventResponse();
                typedResponse.log = log;
                typedResponse.manufacturedBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.productName = (String) eventValues.getNonIndexedValues().get(0).getValue();
                typedResponse.quantity = (BigInteger) eventValues.getNonIndexedValues().get(1).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<ManufacturedBatchCreatedEventResponse> manufacturedBatchCreatedEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(MANUFACTUREDBATCHCREATED_EVENT));
        return manufacturedBatchCreatedEventFlowable(filter);
    }

    public List<ManufacturerInspectionRecordedEventResponse> getManufacturerInspectionRecordedEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(MANUFACTURERINSPECTIONRECORDED_EVENT, transactionReceipt);
        ArrayList<ManufacturerInspectionRecordedEventResponse> responses = new ArrayList<ManufacturerInspectionRecordedEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            ManufacturerInspectionRecordedEventResponse typedResponse = new ManufacturerInspectionRecordedEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.inspectionId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.rawBatchId = (BigInteger) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(2).getValue();
            typedResponse.result = (String) eventValues.getNonIndexedValues().get(0).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<ManufacturerInspectionRecordedEventResponse> manufacturerInspectionRecordedEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, ManufacturerInspectionRecordedEventResponse>() {
            @Override
            public ManufacturerInspectionRecordedEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(MANUFACTURERINSPECTIONRECORDED_EVENT, log);
                ManufacturerInspectionRecordedEventResponse typedResponse = new ManufacturerInspectionRecordedEventResponse();
                typedResponse.log = log;
                typedResponse.inspectionId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.rawBatchId = (BigInteger) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(2).getValue();
                typedResponse.result = (String) eventValues.getNonIndexedValues().get(0).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<ManufacturerInspectionRecordedEventResponse> manufacturerInspectionRecordedEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(MANUFACTURERINSPECTIONRECORDED_EVENT));
        return manufacturerInspectionRecordedEventFlowable(filter);
    }

    public List<ManufacturerToDistributorTransferredEventResponse> getManufacturerToDistributorTransferredEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(MANUFACTURERTODISTRIBUTORTRANSFERRED_EVENT, transactionReceipt);
        ArrayList<ManufacturerToDistributorTransferredEventResponse> responses = new ArrayList<ManufacturerToDistributorTransferredEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            ManufacturerToDistributorTransferredEventResponse typedResponse = new ManufacturerToDistributorTransferredEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.manufacturedBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.distributor = (String) eventValues.getIndexedValues().get(2).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<ManufacturerToDistributorTransferredEventResponse> manufacturerToDistributorTransferredEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, ManufacturerToDistributorTransferredEventResponse>() {
            @Override
            public ManufacturerToDistributorTransferredEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(MANUFACTURERTODISTRIBUTORTRANSFERRED_EVENT, log);
                ManufacturerToDistributorTransferredEventResponse typedResponse = new ManufacturerToDistributorTransferredEventResponse();
                typedResponse.log = log;
                typedResponse.manufacturedBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.distributor = (String) eventValues.getIndexedValues().get(2).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<ManufacturerToDistributorTransferredEventResponse> manufacturerToDistributorTransferredEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(MANUFACTURERTODISTRIBUTORTRANSFERRED_EVENT));
        return manufacturerToDistributorTransferredEventFlowable(filter);
    }

    public List<ProductRecalledEventResponse> getProductRecalledEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(PRODUCTRECALLED_EVENT, transactionReceipt);
        ArrayList<ProductRecalledEventResponse> responses = new ArrayList<ProductRecalledEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            ProductRecalledEventResponse typedResponse = new ProductRecalledEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.manufacturedBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.reason = (String) eventValues.getNonIndexedValues().get(0).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<ProductRecalledEventResponse> productRecalledEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, ProductRecalledEventResponse>() {
            @Override
            public ProductRecalledEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(PRODUCTRECALLED_EVENT, log);
                ProductRecalledEventResponse typedResponse = new ProductRecalledEventResponse();
                typedResponse.log = log;
                typedResponse.manufacturedBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.reason = (String) eventValues.getNonIndexedValues().get(0).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<ProductRecalledEventResponse> productRecalledEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(PRODUCTRECALLED_EVENT));
        return productRecalledEventFlowable(filter);
    }

    public List<RawBatchCreatedEventResponse> getRawBatchCreatedEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(RAWBATCHCREATED_EVENT, transactionReceipt);
        ArrayList<RawBatchCreatedEventResponse> responses = new ArrayList<RawBatchCreatedEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            RawBatchCreatedEventResponse typedResponse = new RawBatchCreatedEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.rawBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.requestId = (BigInteger) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.farmer = (String) eventValues.getIndexedValues().get(2).getValue();
            typedResponse.supplier = (String) eventValues.getNonIndexedValues().get(0).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<RawBatchCreatedEventResponse> rawBatchCreatedEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, RawBatchCreatedEventResponse>() {
            @Override
            public RawBatchCreatedEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(RAWBATCHCREATED_EVENT, log);
                RawBatchCreatedEventResponse typedResponse = new RawBatchCreatedEventResponse();
                typedResponse.log = log;
                typedResponse.rawBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.requestId = (BigInteger) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.farmer = (String) eventValues.getIndexedValues().get(2).getValue();
                typedResponse.supplier = (String) eventValues.getNonIndexedValues().get(0).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<RawBatchCreatedEventResponse> rawBatchCreatedEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(RAWBATCHCREATED_EVENT));
        return rawBatchCreatedEventFlowable(filter);
    }

    public List<RequestCreatedEventResponse> getRequestCreatedEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(REQUESTCREATED_EVENT, transactionReceipt);
        ArrayList<RequestCreatedEventResponse> responses = new ArrayList<RequestCreatedEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            RequestCreatedEventResponse typedResponse = new RequestCreatedEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.requestId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.farmer = (String) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.materialName = (String) eventValues.getNonIndexedValues().get(0).getValue();
            typedResponse.quantity = (BigInteger) eventValues.getNonIndexedValues().get(1).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<RequestCreatedEventResponse> requestCreatedEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, RequestCreatedEventResponse>() {
            @Override
            public RequestCreatedEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(REQUESTCREATED_EVENT, log);
                RequestCreatedEventResponse typedResponse = new RequestCreatedEventResponse();
                typedResponse.log = log;
                typedResponse.requestId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.farmer = (String) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.materialName = (String) eventValues.getNonIndexedValues().get(0).getValue();
                typedResponse.quantity = (BigInteger) eventValues.getNonIndexedValues().get(1).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<RequestCreatedEventResponse> requestCreatedEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(REQUESTCREATED_EVENT));
        return requestCreatedEventFlowable(filter);
    }

    public List<RequestDeletedEventResponse> getRequestDeletedEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(REQUESTDELETED_EVENT, transactionReceipt);
        ArrayList<RequestDeletedEventResponse> responses = new ArrayList<RequestDeletedEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            RequestDeletedEventResponse typedResponse = new RequestDeletedEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.requestId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.farmer = (String) eventValues.getIndexedValues().get(1).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<RequestDeletedEventResponse> requestDeletedEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, RequestDeletedEventResponse>() {
            @Override
            public RequestDeletedEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(REQUESTDELETED_EVENT, log);
                RequestDeletedEventResponse typedResponse = new RequestDeletedEventResponse();
                typedResponse.log = log;
                typedResponse.requestId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.farmer = (String) eventValues.getIndexedValues().get(1).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<RequestDeletedEventResponse> requestDeletedEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(REQUESTDELETED_EVENT));
        return requestDeletedEventFlowable(filter);
    }

    public List<RetailerAllocationCreatedEventResponse> getRetailerAllocationCreatedEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(RETAILERALLOCATIONCREATED_EVENT, transactionReceipt);
        ArrayList<RetailerAllocationCreatedEventResponse> responses = new ArrayList<RetailerAllocationCreatedEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            RetailerAllocationCreatedEventResponse typedResponse = new RetailerAllocationCreatedEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.allocationId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.manufacturedBatchId = (BigInteger) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.retailer = (String) eventValues.getIndexedValues().get(2).getValue();
            typedResponse.distributor = (String) eventValues.getNonIndexedValues().get(0).getValue();
            typedResponse.quantity = (BigInteger) eventValues.getNonIndexedValues().get(1).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<RetailerAllocationCreatedEventResponse> retailerAllocationCreatedEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, RetailerAllocationCreatedEventResponse>() {
            @Override
            public RetailerAllocationCreatedEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(RETAILERALLOCATIONCREATED_EVENT, log);
                RetailerAllocationCreatedEventResponse typedResponse = new RetailerAllocationCreatedEventResponse();
                typedResponse.log = log;
                typedResponse.allocationId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.manufacturedBatchId = (BigInteger) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.retailer = (String) eventValues.getIndexedValues().get(2).getValue();
                typedResponse.distributor = (String) eventValues.getNonIndexedValues().get(0).getValue();
                typedResponse.quantity = (BigInteger) eventValues.getNonIndexedValues().get(1).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<RetailerAllocationCreatedEventResponse> retailerAllocationCreatedEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(RETAILERALLOCATIONCREATED_EVENT));
        return retailerAllocationCreatedEventFlowable(filter);
    }

    public List<SupplierToManufacturerTransferredEventResponse> getSupplierToManufacturerTransferredEvents(TransactionReceipt transactionReceipt) {
        List<Contract.EventValuesWithLog> valueList = extractEventParametersWithLog(SUPPLIERTOMANUFACTURERTRANSFERRED_EVENT, transactionReceipt);
        ArrayList<SupplierToManufacturerTransferredEventResponse> responses = new ArrayList<SupplierToManufacturerTransferredEventResponse>(valueList.size());
        for (Contract.EventValuesWithLog eventValues : valueList) {
            SupplierToManufacturerTransferredEventResponse typedResponse = new SupplierToManufacturerTransferredEventResponse();
            typedResponse.log = eventValues.getLog();
            typedResponse.rawBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
            typedResponse.supplier = (String) eventValues.getIndexedValues().get(1).getValue();
            typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(2).getValue();
            responses.add(typedResponse);
        }
        return responses;
    }

    public Flowable<SupplierToManufacturerTransferredEventResponse> supplierToManufacturerTransferredEventFlowable(EthFilter filter) {
        return web3j.ethLogFlowable(filter).map(new Function<Log, SupplierToManufacturerTransferredEventResponse>() {
            @Override
            public SupplierToManufacturerTransferredEventResponse apply(Log log) {
                Contract.EventValuesWithLog eventValues = extractEventParametersWithLog(SUPPLIERTOMANUFACTURERTRANSFERRED_EVENT, log);
                SupplierToManufacturerTransferredEventResponse typedResponse = new SupplierToManufacturerTransferredEventResponse();
                typedResponse.log = log;
                typedResponse.rawBatchId = (BigInteger) eventValues.getIndexedValues().get(0).getValue();
                typedResponse.supplier = (String) eventValues.getIndexedValues().get(1).getValue();
                typedResponse.manufacturer = (String) eventValues.getIndexedValues().get(2).getValue();
                return typedResponse;
            }
        });
    }

    public Flowable<SupplierToManufacturerTransferredEventResponse> supplierToManufacturerTransferredEventFlowable(DefaultBlockParameter startBlock, DefaultBlockParameter endBlock) {
        EthFilter filter = new EthFilter(startBlock, endBlock, getContractAddress());
        filter.addSingleTopic(EventEncoder.encode(SUPPLIERTOMANUFACTURERTRANSFERRED_EVENT));
        return supplierToManufacturerTransferredEventFlowable(filter);
    }

    public RemoteFunctionCall<TransactionReceipt> createManufacturedBatch(List<BigInteger> rawBatchIds, String productName, BigInteger quantity) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_CREATEMANUFACTUREDBATCH, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.DynamicArray<org.web3j.abi.datatypes.generated.Uint256>(
                        org.web3j.abi.datatypes.generated.Uint256.class,
                        org.web3j.abi.Utils.typeMap(rawBatchIds, org.web3j.abi.datatypes.generated.Uint256.class)), 
                new org.web3j.abi.datatypes.Utf8String(productName), 
                new org.web3j.abi.datatypes.generated.Uint256(quantity)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<TransactionReceipt> createRequest(String materialName, BigInteger quantity, String metadata) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_CREATEREQUEST, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.Utf8String(materialName), 
                new org.web3j.abi.datatypes.generated.Uint256(quantity), 
                new org.web3j.abi.datatypes.Utf8String(metadata)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<TransactionReceipt> deleteRequest(BigInteger requestId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_DELETEREQUEST, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(requestId)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<TransactionReceipt> distributorToRetailer(BigInteger manufacturedBatchId, String retailer, BigInteger quantity) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_DISTRIBUTORTORETAILER, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(manufacturedBatchId), 
                new org.web3j.abi.datatypes.Address(160, retailer), 
                new org.web3j.abi.datatypes.generated.Uint256(quantity)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<TransactionReceipt> farmerToSupplier(BigInteger requestId, String supplier) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_FARMERTOSUPPLIER, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(requestId), 
                new org.web3j.abi.datatypes.Address(160, supplier)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<Tuple6<BigInteger, BigInteger, String, String, String, BigInteger>> getAuthorityInspection(BigInteger inspectionId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETAUTHORITYINSPECTION, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(inspectionId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}, new TypeReference<Uint256>() {}, new TypeReference<Address>() {}, new TypeReference<Utf8String>() {}, new TypeReference<Utf8String>() {}, new TypeReference<Uint256>() {}));
        return new RemoteFunctionCall<Tuple6<BigInteger, BigInteger, String, String, String, BigInteger>>(function,
                new Callable<Tuple6<BigInteger, BigInteger, String, String, String, BigInteger>>() {
                    @Override
                    public Tuple6<BigInteger, BigInteger, String, String, String, BigInteger> call() throws Exception {
                        List<Type> results = executeCallMultipleValueReturn(function);
                        return new Tuple6<BigInteger, BigInteger, String, String, String, BigInteger>(
                                (BigInteger) results.get(0).getValue(), 
                                (BigInteger) results.get(1).getValue(), 
                                (String) results.get(2).getValue(), 
                                (String) results.get(3).getValue(), 
                                (String) results.get(4).getValue(), 
                                (BigInteger) results.get(5).getValue());
                    }
                });
    }

    public RemoteFunctionCall<List> getBatchManufacturerInspections(BigInteger rawBatchId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETBATCHMANUFACTURERINSPECTIONS, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(rawBatchId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<DynamicArray<Uint256>>() {}));
        return new RemoteFunctionCall<List>(function,
                new Callable<List>() {
                    @Override
                    @SuppressWarnings("unchecked")
                    public List call() throws Exception {
                        List<Type> result = (List<Type>) executeCallSingleValueReturn(function, List.class);
                        return convertToNative(result);
                    }
                });
    }

    public RemoteFunctionCall<List> getBatchRetailerAllocations(BigInteger manufacturedBatchId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETBATCHRETAILERALLOCATIONS, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(manufacturedBatchId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<DynamicArray<Uint256>>() {}));
        return new RemoteFunctionCall<List>(function,
                new Callable<List>() {
                    @Override
                    @SuppressWarnings("unchecked")
                    public List call() throws Exception {
                        List<Type> result = (List<Type>) executeCallSingleValueReturn(function, List.class);
                        return convertToNative(result);
                    }
                });
    }

    public RemoteFunctionCall<Tuple8<BigInteger, String, BigInteger, BigInteger, String, String, Boolean, Boolean>> getManufacturedBatch(BigInteger manufacturedBatchId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETMANUFACTUREDBATCH, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(manufacturedBatchId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}, new TypeReference<Utf8String>() {}, new TypeReference<Uint256>() {}, new TypeReference<Uint256>() {}, new TypeReference<Address>() {}, new TypeReference<Address>() {}, new TypeReference<Bool>() {}, new TypeReference<Bool>() {}));
        return new RemoteFunctionCall<Tuple8<BigInteger, String, BigInteger, BigInteger, String, String, Boolean, Boolean>>(function,
                new Callable<Tuple8<BigInteger, String, BigInteger, BigInteger, String, String, Boolean, Boolean>>() {
                    @Override
                    public Tuple8<BigInteger, String, BigInteger, BigInteger, String, String, Boolean, Boolean> call() throws Exception {
                        List<Type> results = executeCallMultipleValueReturn(function);
                        return new Tuple8<BigInteger, String, BigInteger, BigInteger, String, String, Boolean, Boolean>(
                                (BigInteger) results.get(0).getValue(), 
                                (String) results.get(1).getValue(), 
                                (BigInteger) results.get(2).getValue(), 
                                (BigInteger) results.get(3).getValue(), 
                                (String) results.get(4).getValue(), 
                                (String) results.get(5).getValue(), 
                                (Boolean) results.get(6).getValue(), 
                                (Boolean) results.get(7).getValue());
                    }
                });
    }

    public RemoteFunctionCall<BigInteger> getManufacturedBatchCount() {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETMANUFACTUREDBATCHCOUNT, 
                Arrays.<Type>asList(), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}));
        return executeRemoteCallSingleValueReturn(function, BigInteger.class);
    }

    public RemoteFunctionCall<Tuple6<BigInteger, BigInteger, String, String, String, BigInteger>> getManufacturerInspection(BigInteger inspectionId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETMANUFACTURERINSPECTION, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(inspectionId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}, new TypeReference<Uint256>() {}, new TypeReference<Address>() {}, new TypeReference<Utf8String>() {}, new TypeReference<Utf8String>() {}, new TypeReference<Uint256>() {}));
        return new RemoteFunctionCall<Tuple6<BigInteger, BigInteger, String, String, String, BigInteger>>(function,
                new Callable<Tuple6<BigInteger, BigInteger, String, String, String, BigInteger>>() {
                    @Override
                    public Tuple6<BigInteger, BigInteger, String, String, String, BigInteger> call() throws Exception {
                        List<Type> results = executeCallMultipleValueReturn(function);
                        return new Tuple6<BigInteger, BigInteger, String, String, String, BigInteger>(
                                (BigInteger) results.get(0).getValue(), 
                                (BigInteger) results.get(1).getValue(), 
                                (String) results.get(2).getValue(), 
                                (String) results.get(3).getValue(), 
                                (String) results.get(4).getValue(), 
                                (BigInteger) results.get(5).getValue());
                    }
                });
    }

    public RemoteFunctionCall<Tuple9<BigInteger, BigInteger, String, String, String, BigInteger, Boolean, BigInteger, Boolean>> getRawBatch(BigInteger rawBatchId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETRAWBATCH, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(rawBatchId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}, new TypeReference<Uint256>() {}, new TypeReference<Address>() {}, new TypeReference<Address>() {}, new TypeReference<Utf8String>() {}, new TypeReference<Uint256>() {}, new TypeReference<Bool>() {}, new TypeReference<Uint256>() {}, new TypeReference<Bool>() {}));
        return new RemoteFunctionCall<Tuple9<BigInteger, BigInteger, String, String, String, BigInteger, Boolean, BigInteger, Boolean>>(function,
                new Callable<Tuple9<BigInteger, BigInteger, String, String, String, BigInteger, Boolean, BigInteger, Boolean>>() {
                    @Override
                    public Tuple9<BigInteger, BigInteger, String, String, String, BigInteger, Boolean, BigInteger, Boolean> call() throws Exception {
                        List<Type> results = executeCallMultipleValueReturn(function);
                        return new Tuple9<BigInteger, BigInteger, String, String, String, BigInteger, Boolean, BigInteger, Boolean>(
                                (BigInteger) results.get(0).getValue(), 
                                (BigInteger) results.get(1).getValue(), 
                                (String) results.get(2).getValue(), 
                                (String) results.get(3).getValue(), 
                                (String) results.get(4).getValue(), 
                                (BigInteger) results.get(5).getValue(), 
                                (Boolean) results.get(6).getValue(), 
                                (BigInteger) results.get(7).getValue(), 
                                (Boolean) results.get(8).getValue());
                    }
                });
    }

    public RemoteFunctionCall<BigInteger> getRawBatchCount() {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETRAWBATCHCOUNT, 
                Arrays.<Type>asList(), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}));
        return executeRemoteCallSingleValueReturn(function, BigInteger.class);
    }

    public RemoteFunctionCall<List> getRawBatchManufacturedBatches(BigInteger rawBatchId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETRAWBATCHMANUFACTUREDBATCHES, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(rawBatchId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<DynamicArray<Uint256>>() {}));
        return new RemoteFunctionCall<List>(function,
                new Callable<List>() {
                    @Override
                    @SuppressWarnings("unchecked")
                    public List call() throws Exception {
                        List<Type> result = (List<Type>) executeCallSingleValueReturn(function, List.class);
                        return convertToNative(result);
                    }
                });
    }

    public RemoteFunctionCall<Tuple7<BigInteger, String, String, BigInteger, String, Boolean, BigInteger>> getRequest(BigInteger requestId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETREQUEST, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(requestId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}, new TypeReference<Address>() {}, new TypeReference<Utf8String>() {}, new TypeReference<Uint256>() {}, new TypeReference<Utf8String>() {}, new TypeReference<Bool>() {}, new TypeReference<Uint256>() {}));
        return new RemoteFunctionCall<Tuple7<BigInteger, String, String, BigInteger, String, Boolean, BigInteger>>(function,
                new Callable<Tuple7<BigInteger, String, String, BigInteger, String, Boolean, BigInteger>>() {
                    @Override
                    public Tuple7<BigInteger, String, String, BigInteger, String, Boolean, BigInteger> call() throws Exception {
                        List<Type> results = executeCallMultipleValueReturn(function);
                        return new Tuple7<BigInteger, String, String, BigInteger, String, Boolean, BigInteger>(
                                (BigInteger) results.get(0).getValue(), 
                                (String) results.get(1).getValue(), 
                                (String) results.get(2).getValue(), 
                                (BigInteger) results.get(3).getValue(), 
                                (String) results.get(4).getValue(), 
                                (Boolean) results.get(5).getValue(), 
                                (BigInteger) results.get(6).getValue());
                    }
                });
    }

    public RemoteFunctionCall<List> getRequestAuthorityInspections(BigInteger requestId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETREQUESTAUTHORITYINSPECTIONS, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(requestId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<DynamicArray<Uint256>>() {}));
        return new RemoteFunctionCall<List>(function,
                new Callable<List>() {
                    @Override
                    @SuppressWarnings("unchecked")
                    public List call() throws Exception {
                        List<Type> result = (List<Type>) executeCallSingleValueReturn(function, List.class);
                        return convertToNative(result);
                    }
                });
    }

    public RemoteFunctionCall<BigInteger> getRequestCount() {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETREQUESTCOUNT, 
                Arrays.<Type>asList(), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}));
        return executeRemoteCallSingleValueReturn(function, BigInteger.class);
    }

    public RemoteFunctionCall<Tuple6<BigInteger, BigInteger, String, String, BigInteger, BigInteger>> getRetailerAllocation(BigInteger allocationId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETRETAILERALLOCATION, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(allocationId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}, new TypeReference<Uint256>() {}, new TypeReference<Address>() {}, new TypeReference<Address>() {}, new TypeReference<Uint256>() {}, new TypeReference<Uint256>() {}));
        return new RemoteFunctionCall<Tuple6<BigInteger, BigInteger, String, String, BigInteger, BigInteger>>(function,
                new Callable<Tuple6<BigInteger, BigInteger, String, String, BigInteger, BigInteger>>() {
                    @Override
                    public Tuple6<BigInteger, BigInteger, String, String, BigInteger, BigInteger> call() throws Exception {
                        List<Type> results = executeCallMultipleValueReturn(function);
                        return new Tuple6<BigInteger, BigInteger, String, String, BigInteger, BigInteger>(
                                (BigInteger) results.get(0).getValue(), 
                                (BigInteger) results.get(1).getValue(), 
                                (String) results.get(2).getValue(), 
                                (String) results.get(3).getValue(), 
                                (BigInteger) results.get(4).getValue(), 
                                (BigInteger) results.get(5).getValue());
                    }
                });
    }

    public RemoteFunctionCall<BigInteger> getRetailerAllocationCount() {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETRETAILERALLOCATIONCOUNT, 
                Arrays.<Type>asList(), 
                Arrays.<TypeReference<?>>asList(new TypeReference<Uint256>() {}));
        return executeRemoteCallSingleValueReturn(function, BigInteger.class);
    }

    public RemoteFunctionCall<List> getSourceRawBatches(BigInteger manufacturedBatchId) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(FUNC_GETSOURCERAWBATCHES, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(manufacturedBatchId)), 
                Arrays.<TypeReference<?>>asList(new TypeReference<DynamicArray<Uint256>>() {}));
        return new RemoteFunctionCall<List>(function,
                new Callable<List>() {
                    @Override
                    @SuppressWarnings("unchecked")
                    public List call() throws Exception {
                        List<Type> result = (List<Type>) executeCallSingleValueReturn(function, List.class);
                        return convertToNative(result);
                    }
                });
    }

    public RemoteFunctionCall<TransactionReceipt> manufacturerToDistributor(BigInteger manufacturedBatchId, String distributor) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_MANUFACTURERTODISTRIBUTOR, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(manufacturedBatchId), 
                new org.web3j.abi.datatypes.Address(160, distributor)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<TransactionReceipt> recallProduct(BigInteger manufacturedBatchId, String reason) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_RECALLPRODUCT, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(manufacturedBatchId), 
                new org.web3j.abi.datatypes.Utf8String(reason)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<TransactionReceipt> recordAuthorityInspection(BigInteger requestId, String result, String metadata) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_RECORDAUTHORITYINSPECTION, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(requestId), 
                new org.web3j.abi.datatypes.Utf8String(result), 
                new org.web3j.abi.datatypes.Utf8String(metadata)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<TransactionReceipt> recordManufacturerInspection(BigInteger rawBatchId, String result, String metadata) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_RECORDMANUFACTURERINSPECTION, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.generated.Uint256(rawBatchId), 
                new org.web3j.abi.datatypes.Utf8String(result), 
                new org.web3j.abi.datatypes.Utf8String(metadata)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    public RemoteFunctionCall<TransactionReceipt> supplierToManufacturer(List<BigInteger> rawBatchIds, String manufacturer) {
        final org.web3j.abi.datatypes.Function function = new org.web3j.abi.datatypes.Function(
                FUNC_SUPPLIERTOMANUFACTURER, 
                Arrays.<Type>asList(new org.web3j.abi.datatypes.DynamicArray<org.web3j.abi.datatypes.generated.Uint256>(
                        org.web3j.abi.datatypes.generated.Uint256.class,
                        org.web3j.abi.Utils.typeMap(rawBatchIds, org.web3j.abi.datatypes.generated.Uint256.class)), 
                new org.web3j.abi.datatypes.Address(160, manufacturer)), 
                Collections.<TypeReference<?>>emptyList());
        return executeRemoteCallTransaction(function);
    }

    @Deprecated
    public static SupplyChain load(String contractAddress, Web3j web3j, Credentials credentials, BigInteger gasPrice, BigInteger gasLimit) {
        return new SupplyChain(contractAddress, web3j, credentials, gasPrice, gasLimit);
    }

    @Deprecated
    public static SupplyChain load(String contractAddress, Web3j web3j, TransactionManager transactionManager, BigInteger gasPrice, BigInteger gasLimit) {
        return new SupplyChain(contractAddress, web3j, transactionManager, gasPrice, gasLimit);
    }

    public static SupplyChain load(String contractAddress, Web3j web3j, Credentials credentials, ContractGasProvider contractGasProvider) {
        return new SupplyChain(contractAddress, web3j, credentials, contractGasProvider);
    }

    public static SupplyChain load(String contractAddress, Web3j web3j, TransactionManager transactionManager, ContractGasProvider contractGasProvider) {
        return new SupplyChain(contractAddress, web3j, transactionManager, contractGasProvider);
    }

    public static class AuthorityInspectionRecordedEventResponse extends BaseEventResponse {
        public BigInteger inspectionId;

        public BigInteger requestId;

        public String authority;

        public String result;
    }

    public static class FarmerToSupplierTransferredEventResponse extends BaseEventResponse {
        public BigInteger rawBatchId;

        public String farmer;

        public String supplier;
    }

    public static class ManufacturedBatchCreatedEventResponse extends BaseEventResponse {
        public BigInteger manufacturedBatchId;

        public String manufacturer;

        public String productName;

        public BigInteger quantity;
    }

    public static class ManufacturerInspectionRecordedEventResponse extends BaseEventResponse {
        public BigInteger inspectionId;

        public BigInteger rawBatchId;

        public String manufacturer;

        public String result;
    }

    public static class ManufacturerToDistributorTransferredEventResponse extends BaseEventResponse {
        public BigInteger manufacturedBatchId;

        public String manufacturer;

        public String distributor;
    }

    public static class ProductRecalledEventResponse extends BaseEventResponse {
        public BigInteger manufacturedBatchId;

        public String manufacturer;

        public String reason;
    }

    public static class RawBatchCreatedEventResponse extends BaseEventResponse {
        public BigInteger rawBatchId;

        public BigInteger requestId;

        public String farmer;

        public String supplier;
    }

    public static class RequestCreatedEventResponse extends BaseEventResponse {
        public BigInteger requestId;

        public String farmer;

        public String materialName;

        public BigInteger quantity;
    }

    public static class RequestDeletedEventResponse extends BaseEventResponse {
        public BigInteger requestId;

        public String farmer;
    }

    public static class RetailerAllocationCreatedEventResponse extends BaseEventResponse {
        public BigInteger allocationId;

        public BigInteger manufacturedBatchId;

        public String retailer;

        public String distributor;

        public BigInteger quantity;
    }

    public static class SupplierToManufacturerTransferredEventResponse extends BaseEventResponse {
        public BigInteger rawBatchId;

        public String supplier;

        public String manufacturer;
    }
}
